import { Play } from 'lucide-react';
import { useDisplay } from '../display';
import { Button, Dialog } from './ui';

export function GuideDialog({
  onStartBig3,
  onClose,
}: {
  onStartBig3: () => void;
  onClose: () => void;
}) {
  const { d } = useDisplay();
  const rules = [
    [d.guideRule1Title, d.guideRule1Body],
    [d.guideRule2Title, d.guideRule2Body],
    [d.guideRule3Title, d.guideRule3Body],
  ];
  return (
    <Dialog
      title={d.navGuide}
      onClose={onClose}
      className="sm:max-w-lg"
      footer={
        <Button variant="primary" icon={Play} onClick={onStartBig3} className="w-full sm:w-auto">
          {d.guideStartCta}
        </Button>
      }
    >
      <div className="px-4 py-5 sm:px-6">
        <p className="text-base leading-relaxed">{d.guideLead}</p>
        <dl className="mt-5 space-y-4">
          {rules.map(([title, body]) => (
            <div key={title}>
              <dt className="font-bold">{title}</dt>
              <dd className="mt-1 text-sm leading-relaxed text-ink-2">{body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Dialog>
  );
}
