import { useFeatureFlagsStore, type FlagName } from '@/entities/feature-flags';
import { setFlag } from '@/features/toggle-flag';
import { Switch } from '@/shared/ui/switch';

const FLAGS: { name: FlagName; label: string; description: string }[] = [
  {
    name: 'shipping_banner_enabled',
    label: 'Banner de envío',
    description: 'Anuncia el envío gratis a partir de 50 $.',
  },
  {
    name: 'express_checkout_flow',
    label: 'Checkout express',
    description: 'Pago en 1 clic desde el carrito, sin pasar por /checkout.',
  },
];

export function FlagsTab() {
  const flags = useFeatureFlagsStore((state) => state.flags);

  return (
    <ul className="flex flex-col gap-3">
      {FLAGS.map(({ name, label, description }) => (
        <li key={name} className="flex items-center justify-between gap-4">
          <div>
            <p id={`flag-${name}`} className="font-medium">
              {label}
            </p>
            <p className="text-xs text-muted-foreground">{description}</p>
            <code className="text-[0.7rem] text-muted-foreground">{name}</code>
          </div>
          <Switch
            aria-labelledby={`flag-${name}`}
            checked={flags[name]}
            onCheckedChange={(checked) => setFlag(name, checked)}
          />
        </li>
      ))}
    </ul>
  );
}
