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
import type { Placement, StepTarget, TourStep } from '../runtime/types';
import { getTranslation } from '../utils/getTranslation';
import type { FieldOption } from './draft';
import { LocalizedInput } from './LocalizedInput';

const TARGET_TYPES: Array<StepTarget['type']> = ['field', 'anchor', 'selector', 'none'];
const PLACEMENTS: Placement[] = ['top', 'right', 'bottom', 'left'];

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
  step: TourStep;
  number: number;
  count: number;
  languages: string[];
  fields: FieldOption[];
  disabled: boolean;
  onChange: (step: TourStep) => void;
  onMove: (offset: -1 | 1) => void;
  onRemove: () => void;
}

export const StepEditor = ({
  step,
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

  return (
    <Box padding={5} hasRadius borderColor="neutral200" background="neutral0">
      <Flex direction="column" alignItems="stretch" gap={4}>
        <Flex justifyContent="space-between" alignItems="center">
          <Typography tag="h3" variant="delta">
            {t('builder.step', 'Step {number}', { number })}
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
              <IconButton label={t('builder.step.remove', 'Remove step')} onClick={onRemove}>
                <Trash />
              </IconButton>
            </Flex>
          )}
        </Flex>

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
                  onChange({
                    ...step,
                    target: targetOf(String(value) as StepTarget['type'], fields),
                  })
                }
              >
                {TARGET_TYPES.map((type) => (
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
          label={t('builder.step.title', 'Title')}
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
