/**
 * Anwesenheit erfassen — 3-Schritt-Wizard.
 * Steps: 1) Termin auswählen → 2) Mitglieder auswählen und je Mitglied die Teilnahme festlegen → 3) Prüfen & speichern.
 * Reads: termine, mitglieder. Writes: anwesenheiten (mehrere pro Durchlauf, über flow.lists.anwesenheiten).
 * Composes: IntentWizardShell, EntitySelectStep, ListEntries, Bound, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { ListEntries } from '@/components/blocks/ListEntries';
import { Bound } from '@/components/blocks/Bound';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldDate, fieldLookup } from '@/lib/journey';
import { useAnwesenheitErfassenFlow } from '@/lib/journey/flows/AnwesenheitErfassen';
import { tx } from '@/i18n';

export default function AnwesenheitErfassenPage() {
  const [step, setStep] = useState(1);
  const flow = useAnwesenheitErfassenFlow({
    steps: { termin: 1, mitglied: 2, teilnahme: 2 },
    items: {
      termin: r => ({
        id: r.id,
        title: fieldText(r, 'titel'),
        subtitle: [fieldDate(r, 'beginn') ?? '', fieldText(r, 'ort')].filter(Boolean).join(' · '),
      }),
      mitglied: r => ({
        id: r.id,
        title: `${fieldText(r, 'vorname')} ${fieldText(r, 'nachname')}`.trim(),
        subtitle: fieldLookup(r, 'stimme')?.label ?? '',
      }),
    },
    where: {
      termin: r => fieldLookup(r, 'status')?.key !== 'abgesagt',
    },
  });

  return (
    <IntentWizardShell
      title={tx('Anwesenheit erfassen')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Halte für einen Termin fest, wer da war, entschuldigt fehlte oder unentschuldigt fehlte.'),
        needs: [tx('Den Termin'), tx('Die Mitglieder, die erfasst werden sollen')],
      }}
    >
      <WizardStep label={tx('Termin')} description={tx('Für welchen Termin erfasst du die Anwesenheit?')}>
        <EntitySelectStep
          {...flow.picks.termin.select}
          {...flow.pick('termin')}
          searchPlaceholder={tx('Titel oder Ort …')}
        />
      </WizardStep>

      <WizardStep
        label={tx('Mitglieder')}
        description={tx('Wähle ein Mitglied, lege die Teilnahme fest und füge es hinzu — so oft du brauchst.')}
        needs={['termin']}
      >
        <ListEntries list={flow.lists.anwesenheiten} addLabel={tx('Mitglied hinzufügen')}>
          <EntitySelectStep
            {...flow.picks.mitglied.select}
            {...flow.pick('mitglied')}
            searchPlaceholder={tx('Name suchen …')}
          />
          <Bound form={flow.forms.anwesenheiten} name="teilnahme" />
        </ListEntries>
        <StepNav
          onBack={() => setStep(1)}
          onNext={() => flow.validateStep(2)}
          nextStepLabel={tx('Prüfen')}
        />
      </WizardStep>

      <WizardStep label={tx('Prüfen')} description={tx('Alles richtig? Dann speichere die Anwesenheiten.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            whatHappensNext={tx('Für jedes Mitglied wird ein Anwesenheitseintrag zum Termin angelegt.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          next={[
            { label: tx('Termin festlegen oder absagen'), href: '#/intents/termin-festlegen' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
