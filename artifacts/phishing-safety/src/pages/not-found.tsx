import { language } from "../lib/i18n";
import { Card, CardContent } from '@/components/ui/card';
import { AlertCircle } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
      <Card className="w-full max-w-md mx-4">
        <CardContent className="pt-6">
          <div className="flex mb-4 gap-2">
            <AlertCircle className="h-8 w-8 text-red-500" />
            <h1 className="text-2xl font-bold text-gray-900">
              {language === "pl" ? "404 Nie znaleziono strony" : "404 Page Not Found"}
            </h1>
          </div>

          <p className="mt-4 text-sm text-gray-600">
            {language === "pl" ? "Ta strona nie istnieje." : "This page does not exist."}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
