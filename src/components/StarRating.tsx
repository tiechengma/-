import { useI18n } from '../i18n';

function Star({ fill }: { fill: number }) {
  return (
    <span className="relative inline-block text-2xl leading-none">
      <span className="text-gray-300">★</span>
      <span
        className="absolute inset-0 overflow-hidden whitespace-nowrap text-amber-400"
        style={{ width: `${Math.round(fill * 100)}%` }}
      >
        ★
      </span>
    </span>
  );
}

interface Props {
  value?: number;
  onChange: (v: number | undefined) => void;
}

/** 5 星评分，0.5 步长；点击同一分值可清空。 */
export default function StarRating({ value = 0, onChange }: Props) {
  const { t } = useI18n();

  return (
    <div className="flex items-center gap-1">
      {[0, 1, 2, 3, 4].map((i) => {
        const fill = value >= i + 1 ? 1 : value >= i + 0.5 ? 0.5 : 0;
        return (
          <button
            key={i}
            type="button"
            aria-label={`${i + 1}★`}
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const half = e.clientX - rect.left < rect.width / 2;
              const newVal = i + (half ? 0.5 : 1);
              onChange(newVal === value ? undefined : newVal);
            }}
            className="p-0 leading-none"
          >
            <Star fill={fill} />
          </button>
        );
      })}
      {value > 0 && (
        <button type="button" onClick={() => onChange(undefined)} className="ml-1 text-xs text-gray-400">
          {t('rating.clear')}
        </button>
      )}
    </div>
  );
}
