import {
  pipeline,
  type TextClassificationPipeline,
} from "@huggingface/transformers";

export const MESSAGE_MODEL_ID = "Horizon-Labs/phishing-scam-detector-base";
export const MESSAGE_MODEL_REVISION =
  "f1dddff04e7f56dc9f0f068d4e7f0383c583e392";
export const MODEL_TOKEN_LIMIT = 384;

let classifierPromise: Promise<TextClassificationPipeline> | undefined;

function loadClassifier(): Promise<TextClassificationPipeline> {
  if (!classifierPromise) {
    classifierPromise = pipeline("text-classification", MESSAGE_MODEL_ID, {
      device: "cpu",
      dtype: "q8",
      revision: MESSAGE_MODEL_REVISION,
    })
      .then((classifier) => {
        // This model card specifies a 384-token training window; its tokenizer
        // config otherwise permits 8192 tokens.
        classifier.tokenizer._tokenizerConfig.model_max_length =
          MODEL_TOKEN_LIMIT;
        return classifier;
      })
      .catch((error: unknown) => {
        classifierPromise = undefined;
        throw error;
      });
  }

  return classifierPromise;
}

export async function preloadClassifier(): Promise<void> {
  await loadClassifier();
}

export type MessageScores = {
  legitimate: number;
  spam: number;
  fraud: number;
};

export type MessageClassification = {
  scores: MessageScores;
  inputTokens: number;
  evaluatedTokens: number;
  truncated: boolean;
};

export async function classifyMessage(
  subject: string,
  body: string,
): Promise<MessageClassification> {
  const classifier = await loadClassifier();
  const text = subject ? `${subject}\n\n${body}` : body;
  const untruncatedTokens = classifier.tokenizer(text, {
    padding: false,
    truncation: false,
  }).input_ids.dims[1];

  if (typeof untruncatedTokens !== "number") {
    throw new Error("Tokenizer did not return a token count");
  }

  const predictions = await classifier(text, { top_k: null });
  const scores: Partial<MessageScores> = {};

  for (const prediction of predictions) {
    if (!Number.isFinite(prediction.score)) continue;
    switch (prediction.label) {
      case "legitimate":
        scores.legitimate = prediction.score;
        break;
      case "spam":
        scores.spam = prediction.score;
        break;
      case "fraud":
        scores.fraud = prediction.score;
        break;
    }
  }

  if (
    scores.legitimate === undefined ||
    scores.spam === undefined ||
    scores.fraud === undefined
  ) {
    throw new Error("Classifier did not return all expected classes");
  }

  return {
    scores: {
      legitimate: scores.legitimate,
      spam: scores.spam,
      fraud: scores.fraud,
    },
    inputTokens: untruncatedTokens,
    evaluatedTokens: Math.min(untruncatedTokens, MODEL_TOKEN_LIMIT),
    truncated: untruncatedTokens > MODEL_TOKEN_LIMIT,
  };
}
