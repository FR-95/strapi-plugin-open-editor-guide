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
import { locationPath, writeScenario } from '../runtime/scenario';
import { localize } from '../runtime/text';
import type { StepLocation, TourStep } from '../runtime/types';
import { useEditLayoutFields } from '../strapi/unstable';
import { getTranslation } from '../utils/getTranslation';
import { deleteTour, errorMessagesOf, saveTour } from './api';
import {
  changeKind,
  type DraftItem,
  emptyHint,
  emptyStep,
  emptyTour,
  type FieldOption,
  fieldOptions,
  itemsOf,
  languagesOf,
  moveItem,
  stepsFromLayout,
  toPreviewTour,
  withItems,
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

/** Fields of every kind of file. */
interface CommonPatch {
  id?: string;
  version?: number;
  enabled?: boolean;
  roles?: string[];
}
/** Fields of tours, which hints files do not have. */
type ListingPatch = Partial<Pick<ContentTypeDraft, 'title' | 'summary' | 'category' | 'position'>>;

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
  const existing = overview.tours.find((tour) => tour.id === tourId);
  const firstContentType = schema.contentTypes[0]?.uid ?? '';
  const [draft, setDraft] = useState<TourDraft>(() =>
    existing ? structuredClone(existing) : emptyTour(firstContentType)
  );
  const [failure, setFailure] = useState<{ title: string; messages: string[] }>();
  const [saving, setSaving] = useState(false);

  const update = (patch: CommonPatch) => setDraft((current) => ({ ...current, ...patch }));
  const updateListing = (patch: ListingPatch) =>
    setDraft((current) =>
      current.kind === 'hints' ? current : ({ ...current, ...patch } as TourDraft)
    );
  const updateContentTypeTour = (patch: Partial<ContentTypeDraft>) =>
    setDraft((current) => (current.kind === 'contentType' ? { ...current, ...patch } : current));
  const setContentType = (contentType: string) =>
    setDraft((current) => {
      if (current.kind === 'contentType') {
        return { ...current, contentType, ignoredFields: [] };
      }
      return current.kind === 'hints' ? { ...current, contentType } : current;
    });
  // Items keep their shape: plain steps, steps with a location in a use case, or hints.
  const updateSteps = (change: (steps: DraftItem[]) => DraftItem[]) =>
    setDraft((current) => withItems(current, change(itemsOf(current))));

  // Stable React keys for steps: IDs change while typing, indexes change when steps move.
  const keyCounter = useRef(0);
  const nextKey = () => {
    keyCounter.current += 1;
    return `step-key-${keyCounter.current}`;
  };
  const [stepKeys, setStepKeys] = useState<string[]>(() => itemsOf(draft).map(() => nextKey()));
  const moveStep = (index: number, offset: -1 | 1) => {
    updateSteps((steps) => moveItem(steps, index, offset));
    setStepKeys((keys) => moveItem(keys, index, offset));
  };
  const removeStep = (index: number) => {
    updateSteps((steps) => steps.filter((_step, position) => position !== index));
    setStepKeys((keys) => keys.filter((_key, position) => position !== index));
  };
  const addSteps = (steps: DraftItem[]) => {
    updateSteps((current) => [...current, ...steps]);
    setStepKeys((keys) => [...keys, ...steps.map(() => nextKey())]);
  };
  const addStep = () => {
    if (draft.kind === 'hints') {
      addSteps([emptyHint(draft.hints, fieldsFor(draft.contentType)[0]?.value ?? '')]);
      return;
    }
    const location: StepLocation | undefined =
      draft.kind === 'scenario'
        ? (draft.steps.at(-1)?.location ?? { view: 'edit', contentType: firstContentType })
        : undefined;
    addSteps([emptyStep(draft.steps, location)]);
  };

  const canSave = overview.editable && (isNew ? permissions.canCreate : permissions.canUpdate);
  const canDelete = overview.editable && !isNew && permissions.canDelete;
  const readOnly = !canSave;
  const languages = useMemo(() => languagesOf(draft), [draft]);
  const fieldsFor = useMemo(() => {
    const cache = new Map<string, FieldOption[]>();
    return (contentType: string) => {
      const known = cache.get(contentType);
      if (known) {
        return known;
      }
      const options = fieldOptions(schema, contentType);
      cache.set(contentType, options);
      return options;
    };
  }, [schema]);
  // Codes in the file that no role has (anymore) stay selectable, so saving keeps them.
  const roleOptions = useMemo(() => {
    const known = new Set(schema.roles.map((role) => role.code));
    const unknown = (draft.roles ?? []).filter((code) => !known.has(code));
    return [...schema.roles, ...unknown.map((code) => ({ code, name: code }))];
  }, [schema.roles, draft.roles]);
  const fileProblems = overview.problems.filter((problem) => problem.file === `${tourId}.json`);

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

  const canPreview =
    draft.kind === 'scenario'
      ? draft.steps.length > 0
      : draft.contentType !== '' && (draft.kind === 'contentType' || draft.hints.length > 0);
  const preview = () => {
    const tour = toPreviewTour(draft, schema);
    if (tour.kind === 'scenario') {
      const first = tour.steps[0].location;
      writeScenario({ tourId: tour.id || 'preview', segment: 0, resume: true, preview: tour });
      navigate(locationPath(first, tour.contentTypes?.[first.contentType]));
      return;
    }
    setPreviewTour(tour);
    navigate(editViewPath(tour.contentType, tour.contentTypes?.[tour.contentType]?.kind));
  };

  const displayNameOf = (uid: string) =>
    schema.contentTypes.find((model) => model.uid === uid)?.displayName ?? uid;
  const title = isNew
    ? t('builder.newTitle', 'New tour')
    : draft.kind === 'hints'
      ? `${t('builder.kind.hints', 'Field hints')}: ${displayNameOf(draft.contentType)}`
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
              disabled={!canPreview}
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
                  <Field.Root
                    hint={
                      draft.kind === 'hints'
                        ? t(
                            'builder.kind.hintsHint',
                            'Dots next to fields of one edit view that open a short explanation.'
                          )
                        : draft.kind === 'scenario'
                          ? t(
                              'builder.kind.scenarioHint',
                              'Leads through several views, for example from a list to an edit view. Editors start it on the page “Guided Tours”.'
                            )
                          : t(
                              'builder.kind.contentTypeHint',
                              'Explains the edit view of one content type, in its Guide panel.'
                            )
                    }
                  >
                    <Field.Label>{t('builder.field.kind', 'Kind')}</Field.Label>
                    <SingleSelect
                      value={draft.kind}
                      disabled={readOnly}
                      onChange={(value: string | number) =>
                        setDraft((current) =>
                          changeKind(current, String(value) as TourDraft['kind'], firstContentType)
                        )
                      }
                    >
                      <SingleSelectOption value="contentType">
                        {t('builder.kind.contentType', 'Content type tour')}
                      </SingleSelectOption>
                      <SingleSelectOption value="scenario">
                        {t('builder.kind.scenario', 'Use case tour')}
                      </SingleSelectOption>
                      <SingleSelectOption value="hints">
                        {t('builder.kind.hints', 'Field hints')}
                      </SingleSelectOption>
                    </SingleSelect>
                    <Field.Hint />
                  </Field.Root>
                </Grid.Item>
                {draft.kind !== 'scenario' ? (
                  <Grid.Item col={6} xs={12} direction="column" alignItems="stretch">
                    <Field.Root>
                      <Field.Label>{t('builder.field.contentType', 'Content type')}</Field.Label>
                      <SingleSelect
                        value={draft.contentType}
                        disabled={readOnly}
                        onChange={(value: string | number) => setContentType(String(value))}
                      >
                        {schema.contentTypes.map((model) => (
                          <SingleSelectOption key={model.uid} value={model.uid}>
                            {model.displayName}
                          </SingleSelectOption>
                        ))}
                      </SingleSelect>
                    </Field.Root>
                  </Grid.Item>
                ) : null}
                {draft.kind === 'contentType' ? (
                  <Grid.Item col={6} xs={12} direction="column" alignItems="stretch">
                    <Field.Root>
                      <Field.Label>
                        {t('builder.field.ignoredFields', 'Fields without automatic step')}
                      </Field.Label>
                      <MultiSelect
                        value={draft.ignoredFields}
                        disabled={readOnly || !draft.autoFields}
                        withTags
                        onChange={(value: string[]) =>
                          updateContentTypeTour({ ignoredFields: value })
                        }
                      >
                        {fieldsFor(draft.contentType)
                          .filter((field) => !field.value.includes('.'))
                          .map((field) => (
                            <MultiSelectOption key={field.value} value={field.value}>
                              {field.label}
                            </MultiSelectOption>
                          ))}
                      </MultiSelect>
                    </Field.Root>
                  </Grid.Item>
                ) : null}
                <Grid.Item col={3} s={6} xs={12} direction="column" alignItems="stretch">
                  <Field.Root
                    hint={
                      draft.kind === 'hints'
                        ? t(
                            'builder.field.versionHintHints',
                            'Raise it to show dismissed hints again.'
                          )
                        : t(
                            'builder.field.versionHint',
                            'Raise it to show an auto-start tour again.'
                          )
                    }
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
                {draft.kind !== 'hints' ? (
                  <Grid.Item col={3} s={6} xs={12} direction="column" alignItems="stretch">
                    <Field.Root hint={t('builder.field.positionHint', 'Order in the overview.')}>
                      <Field.Label>{t('builder.field.position', 'Position')}</Field.Label>
                      <NumberInput
                        value={draft.position}
                        disabled={readOnly}
                        onValueChange={(value: number | undefined) =>
                          updateListing({ position: value ?? 0 })
                        }
                      />
                      <Field.Hint />
                    </Field.Root>
                  </Grid.Item>
                ) : null}
                <Grid.Item col={6} xs={12} direction="column" alignItems="stretch">
                  <Field.Root
                    hint={t(
                      'builder.field.rolesHint',
                      'Only these roles see the tour. Empty: every role that may read its content types.'
                    )}
                  >
                    <Field.Label>{t('builder.field.roles', 'Roles')}</Field.Label>
                    <MultiSelect
                      value={draft.roles ?? []}
                      disabled={readOnly}
                      withTags
                      onChange={(value: string[]) => update({ roles: value })}
                    >
                      {roleOptions.map((role) => (
                        <MultiSelectOption key={role.code} value={role.code}>
                          {role.name}
                        </MultiSelectOption>
                      ))}
                    </MultiSelect>
                    <Field.Hint />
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
                {draft.kind === 'contentType' ? (
                  <>
                    <Checkbox
                      checked={draft.autoStart}
                      disabled={readOnly}
                      onCheckedChange={(checked: boolean) =>
                        updateContentTypeTour({ autoStart: checked === true })
                      }
                    >
                      {t('builder.field.autoStart', 'Start automatically on the first visit')}
                    </Checkbox>
                    <Checkbox
                      checked={draft.autoFields}
                      disabled={readOnly}
                      onCheckedChange={(checked: boolean) =>
                        updateContentTypeTour({ autoFields: checked === true })
                      }
                    >
                      {t(
                        'builder.field.autoFields',
                        'Explain fields without an own step with their label and description'
                      )}
                    </Checkbox>
                  </>
                ) : null}
              </Flex>
              {draft.kind !== 'hints' ? (
                <>
                  <LocalizedInput
                    label={t('builder.field.title', 'Title')}
                    value={draft.title}
                    languages={languages}
                    disabled={readOnly}
                    onChange={(value) => updateListing({ title: value })}
                  />
                  <LocalizedInput
                    label={t('builder.field.summary', 'Summary')}
                    value={draft.summary}
                    languages={languages}
                    disabled={readOnly}
                    multiline
                    onChange={(value) => updateListing({ summary: value })}
                  />
                  <LocalizedInput
                    label={t('builder.field.category', 'Category')}
                    value={draft.category}
                    languages={languages}
                    disabled={readOnly}
                    onChange={(value) => updateListing({ category: value })}
                  />
                </>
              ) : null}
            </Flex>
          </Box>

          <Flex direction="column" alignItems="stretch" gap={4}>
            <Typography tag="h2" variant="delta">
              {draft.kind === 'hints'
                ? t('builder.section.hints', 'Hints')
                : t('builder.section.steps', 'Steps')}
            </Typography>
            {itemsOf(draft).map((step, index) => (
              <StepEditor
                key={stepKeys[index]}
                step={step}
                variant={draft.kind === 'hints' ? 'hint' : 'step'}
                contentTypes={schema.contentTypes}
                number={index + 1}
                count={itemsOf(draft).length}
                languages={languages}
                fields={fieldsFor(
                  'location' in step
                    ? step.location.contentType
                    : draft.kind === 'scenario'
                      ? ''
                      : draft.contentType
                )}
                disabled={readOnly}
                onChange={(changed) =>
                  updateSteps((steps) =>
                    steps.map((current, position) => (position === index ? changed : current))
                  )
                }
                onMove={(offset) => moveStep(index, offset)}
                onRemove={() => removeStep(index)}
              />
            ))}
            {readOnly ? null : (
              <Flex gap={2} wrap="wrap">
                <Button variant="secondary" startIcon={<Plus />} onClick={addStep}>
                  {draft.kind === 'hints'
                    ? t('builder.hint.add', 'Add hint')
                    : t('builder.step.add', 'Add step')}
                </Button>
                {draft.kind === 'contentType' && draft.contentType ? (
                  <LayoutStepsButton draft={draft} onAdd={addSteps} />
                ) : null}
              </Flex>
            )}
          </Flex>
        </Flex>
      </Layouts.Content>
    </>
  );
};
