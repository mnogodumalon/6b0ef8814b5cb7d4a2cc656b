/**
 * Termin festlegen oder absagen — 3-Schritt-Wizard.
 * Steps: 1) Termin in Planung wählen → 2) Ort, Beginn, Ende und Status prüfen → 3) Prüfen & festlegen/absagen.
 * Reads: termine. Writes: termine (update, über useTerminFestlegenFlow).
 * Composes: IntentWizardShell, EntitySelectStep, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate } from '@/lib/journey';
import { useTerminFestlegenFlow } from '@/lib/journey/flows/TerminFestlegen';
import { tx } from '@/i18n';

export default function TerminFestlegenPage() {
  const [step, setStep] = useState(1);
  const flow = useTerminFestlegenFlow({
    steps: { termine: 1, ort: 2, beginn: 2, ende: 2, status: 2 },
    items: {
      termine: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldDate(r, 'beginn'), fieldText(r, 'ort')].filter(Boolean).join(' · '),
      }),
    },
  });

  return (
    <IntentWizardShell
      title={tx('Termin festlegen oder absagen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Einen geplanten Termin fest zusagen oder absagen.'),
        needs: [tx('Ein Termin in Planung')],
      }}
    >
      <WizardStep label={tx('Termin')} description={tx('Welcher Termin in Planung soll festgelegt werden?')}>
        <EntitySelectStep
          {...flow.picks.termine.select}
          {...flow.pick('termine')}
          searchPlaceholder={tx('Titel oder Ort …')}
        />
      </WizardStep>
      <WizardStep
        label={tx('Details')}
        description={tx('Ort, Beginn und Ende prüfen oder anpassen.')}
        needs={['termine']}
      >
        <div className="space-y-4">
          <Bound form={flow.forms.termine} name="ort" />
          <Bound form={flow.forms.termine} name="beginn" />
          <Bound form={flow.forms.termine} name="ende" />
          <Bound form={flow.forms.termine} name="status" />
          <StepNav
            onBack={() => setStep(1)}
            onNext={() => flow.validateStep(2)}
            nextStepLabel={tx('Prüfen')}
          />
        </div>
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Termin jetzt fest setzen oder absagen.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            variants={flow.actions}
            whatHappensNext={tx('Der Status des Termins wird sofort geändert.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          next={[
            { label: tx('Anwesenheit erfassen'), href: '#/intents/anwesenheit-erfassen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
