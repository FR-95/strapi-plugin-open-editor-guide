import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  Field,
  Flex,
  Grid,
  MultiSelect,
  MultiSelectOption,
  NumberInput,
  SingleSelect,
  SingleSelectOption,
  TextButton,
  TextInput,
  Typography,
} from '@strapi/design-system';
import { ArrowLeft, Check, Eye, Plus, Stack, Trash, WarningCircle } from '@strapi/icons';
import { ConfirmDialog, Layouts, useNotification } from '@strapi/strapi/admin';
import { useMemo, useRef, useState } from 'react';
import { useIntl } from 'react-intl';
import { useNavigate } from 'react-router-dom';

import { editViewPath } from '../runtime/navigation';
import { setPreviewTour } from '../runtime/pending';
import { localize } from '../runtime/text';
import type { TourStep } from '../runtime/types';
import { useEditLayoutFields } from '../strapi/unstable';
import { getTranslation } from '../utils/getTranslation';
import { deleteTour, errorMessagesOf, saveTour } from './api';
import {
  emptyStep,
  emptyTour,
  fieldOptions,
  languagesOf,
  moveItem,
  stepsFromLayout,
  toPreviewTour,
} from './draft';
import { LocalizedInput } from './LocalizedInput';
import { MessageLines } from './MessageLines';
import { StepEditor } from './StepEditor';
import type { BuilderOverview, BuilderSchema, ContentTypeDraft, TourDraft } from './types';

interface LayoutStepsButtonProps {
  draft: ContentTypeDraft;
  onAdd: (steps: TourStep[]) => void;
}

/** Adds a step for each field of the edit layout that has none; mounted only with a content type. */
const LayoutStepsButton = ({ draft, onAdd }: LayoutStepsButtonProps) => {
  const { formatMessage, locale } = useIntl();
  const { toggleNotification } = useNotification();
  const layout = useEditLayoutFields(draft.contentType);
  const add = () => {
    const steps = stepsFromLayout(
      draft.steps,
      layout ?? [],
      locale.split('-')[0].toLowerCase(),
      draft.ignoredFields
    );
    if (steps.length > 0) {
      onAdd(steps);
    } else {
      toggleNotification({
        type: 'info',
        message: formatMessage({
          id: getTranslation('builder.step.fromLayoutNone'),
          defaultMessage: 'Every field of the edit layout has a step already.',
        }),
      });
    }
  };
  return (
    <Button variant="tertiary" startIcon={<Stack />} disabled={!layout} onClick={add}>
      {formatMessage({
        id: getTranslation('builder.step.fromLayout'),
        defaultMessage: 'Add steps for the layout fields',
      })}
    </Button>
  );
};

export interface BuilderPermissions {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

interface TourEditorProps {
  /** Undefined for a new tour. */
  tourId: string | undefined;
  overview: BuilderOverview;
  schema: BuilderSchema;
  permissions: BuilderPermissions;
  onBack: () => void;
  onSaved: (tour: TourDraft) => void;
  onDeleted: (id: string) => void;
}

export const TourEditor = ({
  tourId,
  overview,
  schema,
  permissions,
  onBack,
  onSaved,
  onDeleted,
}: TourEditorProps) => {
  const { formatMessage, locale } = useIntl();
  const t = (id: string, defaultMessage: string, values?: Record<string, string | number>) =>
    formatMessage({ id: getTranslation(id), defaultMessage }, values);
  const navigate = useNavigate();
  const { toggleNotification } = useNotification();

  const isNew = tourId === undefined;
  const existing = overview.tours.find(
    (tour): tour is ContentTypeDraft => tour.id === tourId && tour.kind === 'contentType'
  );
  const [draft, setDraft] = useState<ContentTypeDraft>(() =>
    existing ? structuredClone(existing) : emptyTour(schema.contentTypes[0]?.uid)
  );
  const [failure, setFailure] = useState<{ title: string; messages: string[] }>();
  const [saving, setSaving] = useState(false);
  // Stable React keys for steps: IDs change while typing, indexes change when steps move.
  const keyCounter = useRef(0);
  const nextKey = () => {
    keyCounter.current += 1;
    return `step-key-${keyCounter.current}`;
  };
  const [stepKeys, setStepKeys] = useState<string[]>(() => draft.steps.map(() => nextKey()));
  const moveStep = (index: number, offset: -1 | 1) => {
    update({ steps: moveItem(draft.steps, index, offset) });
    setStepKeys((keys) => moveItem(keys, index, offset));
  };
  const removeStep = (index: number) => {
    update({ steps: draft.steps.filter((_step, position) => position !== index) });
    setStepKeys((keys) => keys.filter((_key, position) => position !== index));
  };
  const addSteps = (steps: TourStep[]) => {
    update({ steps: [...draft.steps, ...steps] });
    setStepKeys((keys) => [...keys, ...steps.map(() => nextKey())]);
  };
  const addStep = () => addSteps([emptyStep(draft.steps)]);

  const canSave = overview.editable && (isNew ? permissions.canCreate : permissions.canUpdate);
  const canDelete = overview.editable && !isNew && permissions.canDelete;
  const readOnly = !canSave;
  const languages = useMemo(() => languagesOf(draft), [draft]);
  const fields = useMemo(
    () => fieldOptions(schema, draft.contentType),
    [schema, draft.contentType]
  );
  const fileProblems = overview.problems.filter((problem) => problem.file === `${tourId}.json`);
  const update = (patch: Partial<ContentTypeDraft>) =>
    setDraft((current) => ({ ...current, ...patch }));

  if (!isNew && !existing) {
    return (
      <Layouts.Content>
        <Flex direction="column" alignItems="flex-start" gap={4} paddingTop={8}>
          <Typography>{t('builder.notFound', 'This tour does not exist (anymore).')}</Typography>
          <TextButton startIcon={<ArrowLeft />} onClick={onBack}>
            {t('builder.back', 'Back')}
          </TextButton>
        </Flex>
      </Layouts.Content>
    );
  }

  const save = async () => {
    setSaving(true);
    setFailure(undefined);
    try {
      const result = await saveTour(draft, isNew);
      toggleNotification({
        type: 'success',
        message: t('builder.saved', 'Saved. Strapi restarts to load the change.'),
      });
      onSaved(result.data);
    } catch (error) {
      setFailure({
        title: t('builder.saveFailed', 'The tour could not be saved.'),
        messages: errorMessagesOf(error),
      });
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    try {
      await deleteTour(draft.id);
      toggleNotification({ type: 'success', message: t('builder.deleted', 'Deleted.') });
      onDeleted(draft.id);
    } catch (error) {
      setFailure({
        title: t('builder.deleteFailed', 'The tour could not be deleted.'),
        messages: errorMessagesOf(error),
      });
    }
  };

  const preview = () => {
    const kind = schema.contentTypes.find((model) => model.uid === draft.contentType)?.kind;
    setPreviewTour(toPreviewTour(draft));
    navigate(editViewPath(draft.contentType, kind));
  };

  const title = isNew
    ? t('builder.newTitle', 'New tour')
    : (localize(draft.title, locale) ?? draft.id);

  return (
    <>
      <Layouts.Header
        title={title}
        subtitle={isNew ? undefined : `${overview.folder}/${draft.id}.json`}
        navigationAction={
          <TextButton startIcon={<ArrowLeft />} onClick={onBack}>
            {t('builder.back', 'Back')}
          </TextButton>
        }
        primaryAction={
          canSave ? (
            <Button startIcon={<Check />} loading={saving} onClick={save}>
              {t('builder.save', 'Save')}
            </Button>
          ) : undefined
        }
        secondaryAction={
          <Flex gap={2}>
            <Button
              variant="secondary"
              startIcon={<Eye />}
              disabled={!draft.contentType}
              onClick={preview}
            >
              {t('builder.preview', 'Preview')}
            </Button>
            {canDelete ? (
              <Dialog.Root>
                <Dialog.Trigger>
                  <Button variant="danger-light" startIcon={<Trash />}>
                    {t('builder.delete', 'Delete')}
                  </Button>
                </Dialog.Trigger>
                <ConfirmDialog onConfirm={remove} variant="danger-light" icon={<WarningCircle />}>
                  {t(
                    'builder.deleteConfirm',
                    'Delete the tour file {file}? Editors no longer see the tour once the change is deployed.',
                    { file: `${draft.id}.json` }
                  )}
                </ConfirmDialog>
              </Dialog.Root>
            ) : null}
          </Flex>
        }
      />
      <Layouts.Content>
        <Flex direction="column" alignItems="stretch" gap={6}>
          {readOnly ? (
            <Alert
              closeLabel={t('builder.close', 'Close')}
              title={t('builder.readOnly.title', 'Read only')}
            >
              {overview.editable
                ? t('builder.noPermission', 'Your role may not change tours.')
                : t(
                    'builder.readOnly',
                    'Tours are edited in development mode and deployed with the code. Here you can view and preview them.'
                  )}
            </Alert>
          ) : null}
          {failure ? (
            <Alert variant="danger" closeLabel={t('builder.close', 'Close')} title={failure.title}>
              <MessageLines messages={failure.messages} />
            </Alert>
          ) : null}
          {fileProblems.length > 0 ? (
            <Alert
              variant="warning"
              closeLabel={t('builder.close', 'Close')}
              title={t('builder.warnings', 'Warnings for this tour')}
            >
              <MessageLines messages={fileProblems.map((problem) => problem.message)} />
            </Alert>
          ) : null}

          <Box padding={6} background="neutral0" hasRadius shadow="tableShadow">
            <Flex direction="column" alignItems="stretch" gap={5}>
              <Typography tag="h2" variant="delta">
                {t('builder.section.general', 'General')}
              </Typography>
              <Grid.Root gap={4}>
                <Grid.Item col={6} xs={12} direction="column" alignItems="stretch">
                  <Field.Root
                    hint={t(
                      'builder.field.idHint',
                      'File name {file}. Lowercase letters, digits and hyphens; it cannot change later.',
                      { file: `${draft.id || '…'}.json` }
                    )}
                  >
                    <Field.Label>{t('builder.field.id', 'ID')}</Field.Label>
                    <TextInput
                      value={draft.id}
                      disabled={readOnly || !isNew}
                      onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                        update({ id: event.target.value })
                      }
                    />
                    <Field.Hint />
                  </Field.Root>
                </Grid.Item>
                <Grid.Item col={6} xs={12} direction="column" alignItems="stretch">
                  <Field.Root>
                    <Field.Label>{t('builder.field.contentType', 'Content type')}</Field.Label>
                    <SingleSelect
                      value={draft.contentType}
                      disabled={readOnly}
                      onChange={(value: string | number) =>
                        update({ contentType: String(value), ignoredFields: [] })
                      }
                    >
                      {schema.contentTypes.map((model) => (
                        <SingleSelectOption key={model.uid} value={model.uid}>
                          {model.displayName}
                        </SingleSelectOption>
                      ))}
                    </SingleSelect>
                  </Field.Root>
                </Grid.Item>
                <Grid.Item col={3} s={6} xs={12} direction="column" alignItems="stretch">
                  <Field.Root
                    hint={t(
                      'builder.field.versionHint',
                      'Raise it to show an auto-start tour again.'
                    )}
                  >
                    <Field.Label>{t('builder.field.version', 'Version')}</Field.Label>
                    <NumberInput
                      value={draft.version}
                      disabled={readOnly}
                      onValueChange={(value: number | undefined) => update({ version: value ?? 1 })}
                    />
                    <Field.Hint />
                  </Field.Root>
                </Grid.Item>
                <Grid.Item col={3} s={6} xs={12} direction="column" alignItems="stretch">
                  <Field.Root hint={t('builder.field.positionHint', 'Order in the overview.')}>
                    <Field.Label>{t('builder.field.position', 'Position')}</Field.Label>
                    <NumberInput
                      value={draft.position}
                      disabled={readOnly}
                      onValueChange={(value: number | undefined) =>
                        update({ position: value ?? 0 })
                      }
                    />
                    <Field.Hint />
                  </Field.Root>
                </Grid.Item>
                <Grid.Item col={6} xs={12} direction="column" alignItems="stretch">
                  <Field.Root>
                    <Field.Label>
                      {t('builder.field.ignoredFields', 'Fields without automatic step')}
                    </Field.Label>
                    <MultiSelect
                      value={draft.ignoredFields}
                      disabled={readOnly || !draft.autoFields}
                      withTags
                      onChange={(value: string[]) => update({ ignoredFields: value })}
                    >
                      {fields
                        .filter((field) => !field.value.includes('.'))
                        .map((field) => (
                          <MultiSelectOption key={field.value} value={field.value}>
                            {field.label}
                          </MultiSelectOption>
                        ))}
                    </MultiSelect>
                  </Field.Root>
                </Grid.Item>
              </Grid.Root>
              <Flex direction="column" alignItems="flex-start" gap={3}>
                <Checkbox
                  checked={draft.enabled}
                  disabled={readOnly}
                  onCheckedChange={(checked: boolean) => update({ enabled: checked === true })}
                >
                  {t('builder.field.enabled', 'Visible to editors')}
                </Checkbox>
                <Checkbox
                  checked={draft.autoStart}
                  disabled={readOnly}
                  onCheckedChange={(checked: boolean) => update({ autoStart: checked === true })}
                >
                  {t('builder.field.autoStart', 'Start automatically on the first visit')}
                </Checkbox>
                <Checkbox
                  checked={draft.autoFields}
                  disabled={readOnly}
                  onCheckedChange={(checked: boolean) => update({ autoFields: checked === true })}
                >
                  {t(
                    'builder.field.autoFields',
                    'Explain fields without an own step with their label and description'
                  )}
                </Checkbox>
              </Flex>
              <LocalizedInput
                label={t('builder.field.title', 'Title')}
                value={draft.title}
                languages={languages}
                disabled={readOnly}
                onChange={(value) => update({ title: value })}
              />
              <LocalizedInput
                label={t('builder.field.summary', 'Summary')}
                value={draft.summary}
                languages={languages}
                disabled={readOnly}
                multiline
                onChange={(value) => update({ summary: value })}
              />
              <LocalizedInput
                label={t('builder.field.category', 'Category')}
                value={draft.category}
                languages={languages}
                disabled={readOnly}
                onChange={(value) => update({ category: value })}
              />
            </Flex>
          </Box>

          <Flex direction="column" alignItems="stretch" gap={4}>
            <Typography tag="h2" variant="delta">
              {t('builder.section.steps', 'Steps')}
            </Typography>
            {draft.steps.map((step, index) => (
              <StepEditor
                key={stepKeys[index]}
                step={step}
                number={index + 1}
                count={draft.steps.length}
                languages={languages}
                fields={fields}
                disabled={readOnly}
                onChange={(changed) =>
                  update({
                    steps: draft.steps.map((current, position) =>
                      position === index ? changed : current
                    ),
                  })
                }
                onMove={(offset) => moveStep(index, offset)}
                onRemove={() => removeStep(index)}
              />
            ))}
            {readOnly ? null : (
              <Flex gap={2} wrap="wrap">
                <Button variant="secondary" startIcon={<Plus />} onClick={addStep}>
                  {t('builder.step.add', 'Add step')}
                </Button>
                {draft.contentType ? <LayoutStepsButton draft={draft} onAdd={addSteps} /> : null}
              </Flex>
            )}
          </Flex>
        </Flex>
      </Layouts.Content>
    </>
  );
};
