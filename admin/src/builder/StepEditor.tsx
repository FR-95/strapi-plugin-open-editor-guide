import {
  Box,
  Field,
  Flex,
  Grid,
  IconButton,
  SingleSelect,
  SingleSelectOption,
  TextInput,
  Typography,
} from '@strapi/design-system';
import { ArrowDown, ArrowUp, Trash } from '@strapi/icons';
import { useIntl } from 'react-intl';

import { UI_ANCHOR_NAMES } from '../runtime/anchors';
import type { Placement, ScenarioStep, StepLocation, StepTarget } from '../runtime/types';
import { getTranslation } from '../utils/getTranslation';
import type { DraftItem, FieldOption } from './draft';
import { LocalizedInput } from './LocalizedInput';
import type { BuilderSchema } from './types';

const TARGET_TYPES: Array<StepTarget['type']> = ['field', 'anchor', 'selector', 'none'];
const PLACEMENTS: Placement[] = ['top', 'right', 'bottom', 'left'];

/** A field target belongs to the edit view of one content type; a new location drops it. */
const moveTo = (step: ScenarioStep, location: StepLocation): ScenarioStep => ({
  ...step,
  location,
  target: step.target.type === 'field' ? { type: 'none' } : step.target,
});

const targetOf = (type: StepTarget['type'], fields: FieldOption[]): StepTarget => {
  switch (type) {
    case 'field':
      return { type, field: fields[0]?.value ?? '' };
    case 'anchor':
      return { type, anchor: UI_ANCHOR_NAMES[0] };
    case 'selector':
      return { type, selector: '' };
    case 'none':
      return { type };
  }
};

interface StepEditorProps {
  step: DraftItem;
  /** Hints always point to an element and have an optional title. */
  variant?: 'step' | 'hint';
  /** Content types for the location of use case steps. */
  contentTypes: BuilderSchema['contentTypes'];
  number: number;
  count: number;
  languages: string[];
  fields: FieldOption[];
  disabled: boolean;
  onChange: (step: DraftItem) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}

export const StepEditor = ({
  step,
  variant = 'step',
  contentTypes,
  number,
  count,
  languages,
  fields,
  disabled,
  onChange,
  onMove,
  onRemove,
}: StepEditorProps) => {
  const { formatMessage } = useIntl();
  const t = (id: string, defaultMessage: string, values?: Record<string, string | number>) =>
    formatMessage({ id: getTranslation(id), defaultMessage }, values);
  const { target } = step;
  const isHint = variant === 'hint';
  const inListView = 'location' in step && step.location.view === 'list';
  const collectionTypes = contentTypes.filter((model) => model.kind === 'collectionType');

  return (
    <Box padding={5} hasRadius borderColor="neutral200" background="neutral0">
      <Flex direction="column" alignItems="stretch" gap={4}>
        <Flex justifyContent="space-between" alignItems="center">
          <Typography tag="h3" variant="delta">
            {isHint
              ? t('builder.hint', 'Hint {number}', { number })
              : t('builder.step', 'Step {number}', { number })}
          </Typography>
          {disabled ? null : (
            <Flex gap={1}>
              <IconButton
                label={t('builder.step.up', 'Move up')}
                disabled={number === 1}
                onClick={() => onMove(-1)}
              >
                <ArrowUp />
              </IconButton>
              <IconButton
                label={t('builder.step.down', 'Move down')}
                disabled={number === count}
                onClick={() => onMove(1)}
              >
                <ArrowDown />
              </IconButton>
              <IconButton
                label={
                  isHint
                    ? t('builder.hint.remove', 'Remove hint')
                    : t('builder.step.remove', 'Remove step')
                }
                onClick={onRemove}
              >
                <Trash />
              </IconButton>
            </Flex>
          )}
        </Flex>

        {'location' in step ? (
          <Grid.Root gap={4}>
            <Grid.Item col={6} xs={12} direction="column" alignItems="stretch">
              <Field.Root>
                <Field.Label>{t('builder.step.view', 'View')}</Field.Label>
                <SingleSelect
                  value={step.location.view}
                  disabled={disabled}
                  onChange={(value: string | number) => {
                    const view = String(value) as StepLocation['view'];
                    const keeps =
                      view === 'edit' ||
                      collectionTypes.some((model) => model.uid === step.location.contentType);
                    const contentType = keeps
                      ? step.location.contentType
                      : (collectionTypes[0]?.uid ?? step.location.contentType);
                    onChange(moveTo(step, { view, contentType }));
                  }}
                >
                  <SingleSelectOption value="edit">
                    {t('builder.view.edit', 'Edit view')}
                  </SingleSelectOption>
                  <SingleSelectOption value="list">
                    {t('builder.view.list', 'List view')}
                  </SingleSelectOption>
                </SingleSelect>
              </Field.Root>
            </Grid.Item>
            <Grid.Item col={6} xs={12} direction="column" alignItems="stretch">
              <Field.Root>
                <Field.Label>{t('builder.step.contentType', 'Content type')}</Field.Label>
                <SingleSelect
                  value={step.location.contentType}
                  disabled={disabled}
                  onChange={(value: string | number) =>
                    onChange(moveTo(step, { ...step.location, contentType: String(value) }))
                  }
                >
                  {(inListView ? collectionTypes : contentTypes).map((model) => (
                    <SingleSelectOption key={model.uid} value={model.uid}>
                      {model.displayName}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
              </Field.Root>
            </Grid.Item>
          </Grid.Root>
        ) : null}

        <Grid.Root gap={4}>
          <Grid.Item col={3} s={6} xs={12} direction="column" alignItems="stretch">
            <Field.Root>
              <Field.Label>{t('builder.step.id', 'Step ID')}</Field.Label>
              <TextInput
                value={step.id}
                disabled={disabled}
                onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                  onChange({ ...step, id: event.target.value })
                }
              />
            </Field.Root>
          </Grid.Item>
          <Grid.Item col={3} s={6} xs={12} direction="column" alignItems="stretch">
            <Field.Root>
              <Field.Label>{t('builder.step.target', 'Highlights')}</Field.Label>
              <SingleSelect
                value={target.type}
                disabled={disabled}
                onChange={(value: string | number) =>
                  // Hints are not offered "none", so a hint keeps a target with an element.
                  onChange({
                    ...step,
                    target: targetOf(String(value) as StepTarget['type'], fields),
                  } as DraftItem)
                }
              >
                {TARGET_TYPES.filter(
                  (type) => !(inListView && type === 'field') && !(isHint && type === 'none')
                ).map((type) => (
                  <SingleSelectOption key={type} value={type}>
                    {t(`builder.target.${type}`, type)}
                  </SingleSelectOption>
                ))}
              </SingleSelect>
            </Field.Root>
          </Grid.Item>
          <Grid.Item col={3} s={6} xs={12} direction="column" alignItems="stretch">
            {target.type === 'field' ? (
              <Field.Root>
                <Field.Label>{t('builder.step.field', 'Field')}</Field.Label>
                <SingleSelect
                  value={target.field}
                  disabled={disabled}
                  onChange={(value: string | number) =>
                    onChange({ ...step, target: { type: 'field', field: String(value) } })
                  }
                >
                  {fields.map((field) => (
                    <SingleSelectOption key={field.value} value={field.value}>
                      {field.label}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
              </Field.Root>
            ) : null}
            {target.type === 'anchor' ? (
              <Field.Root>
                <Field.Label>{t('builder.step.anchor', 'Part')}</Field.Label>
                <SingleSelect
                  value={target.anchor}
                  disabled={disabled}
                  onChange={(value: string | number) =>
                    onChange({ ...step, target: { type: 'anchor', anchor: String(value) } })
                  }
                >
                  {UI_ANCHOR_NAMES.map((anchor) => (
                    <SingleSelectOption key={anchor} value={anchor}>
                      {t(`builder.anchor.${anchor}`, anchor)}
                    </SingleSelectOption>
                  ))}
                </SingleSelect>
              </Field.Root>
            ) : null}
            {target.type === 'selector' ? (
              <Field.Root>
                <Field.Label>{t('builder.step.selector', 'Selector')}</Field.Label>
                <TextInput
                  value={target.selector}
                  disabled={disabled}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                    onChange({
                      ...step,
                      target: { type: 'selector', selector: event.target.value },
                    })
                  }
                />
              </Field.Root>
            ) : null}
          </Grid.Item>
          <Grid.Item col={3} s={6} xs={12} direction="column" alignItems="stretch">
            <Field.Root>
              <Field.Label>{t('builder.step.placement', 'Popover position')}</Field.Label>
              <SingleSelect
                value={step.placement ?? 'auto'}
                disabled={disabled}
                onChange={(value: string | number) =>
                  onChange({
                    ...step,
                    placement: value === 'auto' ? undefined : (String(value) as Placement),
                  })
                }
              >
                <SingleSelectOption value="auto">
                  {t('builder.placement.auto', 'Automatic')}
                </SingleSelectOption>
                {PLACEMENTS.map((placement) => (
                  <SingleSelectOption key={placement} value={placement}>
                    {t(`builder.placement.${placement}`, placement)}
                  </SingleSelectOption>
                ))}
              </SingleSelect>
            </Field.Root>
          </Grid.Item>
        </Grid.Root>

        <LocalizedInput
          label={
            isHint ? t('builder.hint.title', 'Title (optional)') : t('builder.step.title', 'Title')
          }
          value={step.title}
          languages={languages}
          disabled={disabled}
          onChange={(title) => onChange({ ...step, title })}
        />
        <LocalizedInput
          label={t('builder.step.body', 'Text')}
          value={step.body}
          languages={languages}
          disabled={disabled}
          multiline
          markdown
          hint={t(
            'builder.step.bodyHint',
            'Markdown: **bold**, *italic*, lists, [links](https://…)'
          )}
          onChange={(body) => onChange({ ...step, body })}
        />
      </Flex>
    </Box>
  );
};
