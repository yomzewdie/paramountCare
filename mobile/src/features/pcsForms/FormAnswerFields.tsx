import { memo, useCallback, useLayoutEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { choiceKey, followUpApplies, itemColumns, ratingKey, type ChecklistContent, type FormAnswers, type FormOption, type QuestionnaireContent } from '@pcs/shared';
import { YesNoField } from '../../components/YesNoField';
import { MultiSelectField } from '../../components/MultiSelectField';
import { TextField } from '../../components/TextField';
import { useTheme } from '../../theme/ThemeProvider';
import { sectionProgress } from './pcsFormsLogic';

// The applicant-facing questions of a PCS questionnaire or skills checklist,
// rendered from the form's own content (shared formContent.ts, served with
// the form list) — so a new checklist needs no app release. Nothing is ever
// preselected; `errors` (by question / item id) mark what is still missing.

type Change = (next: FormAnswers) => void;

/** One choice from a short list, as radio chips (a source's own rating scale, or a single-choice question). */
function ChoiceChips({ label, options, value, onChange, error, compact }: {
  label: string; options: readonly FormOption[]; value: string | undefined; onChange: (v: string) => void; error?: string; compact?: boolean;
}) {
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={[styles.chips, { gap: theme.spacing.xs }]}>
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            accessibilityLabel={compact ? `${o.value}, ${o.label}` : o.label}
            style={[styles.chip, {
              minHeight: theme.minTouchTarget, borderRadius: theme.radii.sm, paddingHorizontal: theme.spacing.sm,
              borderColor: selected ? theme.colors.primary : error ? theme.colors.danger : theme.colors.border,
              backgroundColor: selected ? theme.colors.primary : theme.colors.surface,
            }]}
          >
            <Text style={[theme.typography.bodyStrong, { color: selected ? theme.colors.surface : theme.colors.text }]}>{compact ? o.value : o.label}</Text>
            {compact ? <Text style={[theme.typography.caption, { color: selected ? theme.colors.surface : theme.colors.textMuted }]}>{o.label}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function QuestionnaireFields({ content, value, onChange, errors }: { content: QuestionnaireContent; value: FormAnswers; onChange: Change; errors: Record<string, string> }) {
  const theme = useTheme();
  const explanations = value.explanations ?? {};
  const setAnswer = (id: string, a: string | string[]) => onChange({ answers: { ...value.answers, [id]: a }, explanations });
  const setExplanation = (id: string, text: string) => onChange({ answers: value.answers, explanations: { ...explanations, [id]: text } });

  return (
    <View>
      {content.sections.map((section, sIndex) => (
        <View key={section.title ?? section.intro ?? `section-${sIndex}`} style={{ marginBottom: theme.spacing.md }}>
          {section.title ? <Text style={[theme.typography.bodyStrong, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{section.title}</Text> : null}
          {section.intro ? <Text style={[theme.typography.body, { color: theme.colors.text, marginBottom: theme.spacing.sm }]}>{section.intro}</Text> : null}
          {section.questions.map((q) => {
            const a = value.answers[q.id];
            return (
              <View key={q.id} testID={`question-${q.id}`}>
                {q.kind === 'yes_no' ? (
                  <YesNoField label={q.prompt} required={q.required} value={a === 'yes' ? true : a === 'no' ? false : null} onChange={(yes) => setAnswer(q.id, yes ? 'yes' : 'no')} error={errors[q.id]} />
                ) : q.kind === 'multi' ? (
                  <MultiSelectField
                    label={q.prompt} required={q.required} options={q.options ?? []} values={Array.isArray(a) ? a : []} error={errors[q.id]}
                    onToggle={(v) => { const cur = Array.isArray(a) ? a : []; setAnswer(q.id, cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]); }}
                  />
                ) : (
                  <View style={{ marginBottom: theme.spacing.md }}>
                    <Text style={[theme.typography.bodyStrong, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>
                      {q.prompt}{q.required ? <Text style={{ color: theme.colors.danger }}> *</Text> : null}
                    </Text>
                    <ChoiceChips label={q.prompt} options={q.options ?? []} value={typeof a === 'string' ? a : undefined} onChange={(v) => setAnswer(q.id, v)} error={errors[q.id]} />
                    {errors[q.id] ? <Text style={[theme.typography.caption, { color: theme.colors.danger, marginTop: theme.spacing.xs }]}>{errors[q.id]}</Text> : null}
                  </View>
                )}
                {q.note ? <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: -theme.spacing.sm, marginBottom: theme.spacing.md }]}>{q.note}</Text> : null}
                {(q.followUps ?? []).filter((f) => followUpApplies(a, f)).map((f) => (
                  <TextField
                    key={f.id} label={f.prompt} required={f.required} value={explanations[f.id] ?? ''} maxLength={f.maxLength}
                    onChangeText={(t) => setExplanation(f.id, t)} error={errors[f.id]}
                  />
                ))}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** A section's display name: as printed, or — for a table the source prints without a heading — its position. */
export const sectionLabel = (section: ChecklistContent['sections'][number], index: number): string =>
  [section.heading, section.title || `Section ${index + 1}`].filter(Boolean).join(' — ');

const ChecklistSectionCard = memo(function ChecklistSectionCard({ content, section, index, value, errors, expanded, onToggle, onRate }: {
  content: ChecklistContent; section: ChecklistContent['sections'][number]; index: number; value: FormAnswers; errors: Record<string, string>;
  expanded: boolean; onToggle: (id: string) => void; onRate: (key: string, rating: string) => void;
}) {
  const theme = useTheme();
  const p = sectionProgress(content, section, value);
  const missing = section.items.some((i) => itemColumns(content, i).some((c) => errors[ratingKey(i.id, c)]));
  const name = sectionLabel(section, index);
  const columnLabel = (c: string | null) => content.ratingColumns?.find((o) => o.value === c)?.label ?? '';
  return (
    <View style={{ marginBottom: theme.spacing.sm, borderWidth: 1, borderRadius: theme.radii.sm, borderColor: missing ? theme.colors.danger : theme.colors.border }}>
      <Pressable
        onPress={() => onToggle(section.id)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${name}, ${p.rated} of ${p.total} rated`}
        style={{ minHeight: theme.minTouchTarget, padding: theme.spacing.sm, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
      >
        <Text style={[theme.typography.bodyStrong, { color: theme.colors.text, flex: 1 }]}>{name}</Text>
        <Text style={[theme.typography.caption, { color: p.rated === p.total ? theme.colors.success : theme.colors.textMuted }]}>{p.rated} of {p.total}</Text>
      </Pressable>
      {expanded ? (
        <View style={{ paddingHorizontal: theme.spacing.sm, paddingBottom: theme.spacing.sm }}>
          {section.items.map((item, i) => {
            const prev = section.items[i - 1];
            const showParent = item.parentGroup && item.parentGroup !== prev?.parentGroup;
            const showGroup = item.group && (item.group !== prev?.group || showParent);
            return (
              <View key={item.id} testID={`skill-${item.id}`} style={{ marginBottom: theme.spacing.md }}>
                {showParent ? <Text style={[theme.typography.bodyStrong, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{item.parentGroup}</Text> : null}
                {showGroup ? <Text style={[theme.typography.bodyStrong, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{item.group}</Text> : null}
                <Text style={[theme.typography.body, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{item.label}</Text>
                {item.choice ? (
                  <View style={{ marginBottom: theme.spacing.xs }}>
                    <ChoiceChips
                      label={item.label} options={item.choice.options} value={typeof value.answers[choiceKey(item.id)] === 'string' ? String(value.answers[choiceKey(item.id)]) : undefined}
                      onChange={(v) => onRate(choiceKey(item.id), v)} error={errors[choiceKey(item.id)]}
                    />
                    {!item.choice.required ? <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: 2 }]}>Optional</Text> : null}
                  </View>
                ) : null}
                {itemColumns(content, item).map((column) => {
                  const key = ratingKey(item.id, column);
                  const v = value.answers[key];
                  return (
                    <View key={key} style={{ marginBottom: column ? theme.spacing.xs : 0 }}>
                      {column ? <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginBottom: 2 }]}>{columnLabel(column)}</Text> : null}
                      <ChoiceChips
                        label={column ? `${item.label}, ${columnLabel(column)}` : item.label} options={content.ratingScale}
                        value={typeof v === 'string' ? v : undefined} onChange={(r) => onRate(key, r)} error={errors[key]} compact
                      />
                      {errors[key] ? <Text style={[theme.typography.caption, { color: theme.colors.danger, marginTop: theme.spacing.xs }]}>{errors[key]}</Text> : null}
                    </View>
                  );
                })}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
});

function ChecklistTextTables({ content, value, onText }: { content: ChecklistContent; value: FormAnswers; onText: (key: string, text: string) => void }) {
  const theme = useTheme();
  const text = value.explanations ?? {};
  return (
    <>
      {(content.textTables ?? []).map((t) => (
        <View key={t.id} testID={`text-table-${t.id}`} style={{ marginBottom: theme.spacing.md }}>
          <Text style={[theme.typography.bodyStrong, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{t.title}</Text>
          <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginBottom: theme.spacing.sm }]}>Optional — {t.valueHeader}</Text>
          {t.rows.map((r) => (
            <TextField key={r.id} label={r.label} hint={t.valueHeader} value={text[`${t.id}.${r.id}`] ?? ''} maxLength={t.maxLength} onChangeText={(v) => onText(`${t.id}.${r.id}`, v)} />
          ))}
          {Array.from({ length: t.otherRows ?? 0 }, (_, n) => (
            <View key={`other${n + 1}`}>
              {n === 0 && t.otherLabel ? <Text style={[theme.typography.body, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{t.otherLabel}</Text> : null}
              <TextField label={`${t.labelHeader} (${n + 1})`} value={text[`${t.id}.other${n + 1}.label`] ?? ''} maxLength={t.maxLength} onChangeText={(v) => onText(`${t.id}.other${n + 1}.label`, v)} />
              <TextField label={`${t.valueHeader} (${n + 1})`} value={text[`${t.id}.other${n + 1}.value`] ?? ''} maxLength={t.maxLength} onChangeText={(v) => onText(`${t.id}.other${n + 1}.value`, v)} />
            </View>
          ))}
        </View>
      ))}
    </>
  );
}

export function ChecklistFields({ content, value, onChange, errors }: { content: ChecklistContent; value: FormAnswers; onChange: Change; errors: Record<string, string> }) {
  const theme = useTheme();
  // One section open at a time (a long checklist renders one section's skills); starts on the first with an unrated skill.
  const firstOpen = content.sections.find((s) => { const p = sectionProgress(content, s, value); return p.rated < p.total; })?.id ?? content.sections[0]?.id ?? null;
  const [open, setOpen] = useState<string | null>(firstOpen);
  // The latest answers, so the memoised sections' handlers never act on stale ones.
  const latest = useRef(value);
  useLayoutEffect(() => { latest.current = value; }, [value]);
  const onRate = useCallback((key: string, rating: string) => {
    onChange({ ...latest.current, answers: { ...latest.current.answers, [key]: rating } });
  }, [onChange]);
  const onText = useCallback((key: string, text: string) => {
    onChange({ ...latest.current, explanations: { ...(latest.current.explanations ?? {}), [key]: text } });
  }, [onChange]);
  const onToggle = useCallback((id: string) => setOpen((cur) => (cur === id ? null : id)), []);

  return (
    <View>
      <Text style={[theme.typography.body, { color: theme.colors.text, marginBottom: theme.spacing.xs }]}>{content.instructions}</Text>
      <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginBottom: theme.spacing.md }]}>
        {content.ratingScale.map((o) => `${o.value} = ${o.label}`).join('   ')}
      </Text>
      {content.sections.map((section, index) => (
        <ChecklistSectionCard
          key={section.id} content={content} section={section} index={index} value={value} errors={errors}
          expanded={open === section.id} onToggle={onToggle} onRate={onRate}
        />
      ))}
      <ChecklistTextTables content={content} value={value} onText={onText} />
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { flexGrow: 1, flexBasis: 60, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 4 },
});
