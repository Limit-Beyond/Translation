import { LANGUAGES } from '../constants';

interface LanguageSelectProps {
  value: string;
  onChange: (value: string) => void;
  label: string;
}

export default function LanguageSelect({ value, onChange, label }: LanguageSelectProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm text-gray-500 w-12">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent cursor-pointer"
      >
        {LANGUAGES.map((lang) => (
          <option key={lang.value} value={lang.value}>
            {lang.label}
          </option>
        ))}
      </select>
    </div>
  );
}
