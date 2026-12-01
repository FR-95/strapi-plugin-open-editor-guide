import { Field, Flex, Textarea, TextInput } from '@strapi/design-system';
import { useIntl } from 'react-intl';

import type { LocalizedText } from '../runtime/types';
import { getTranslation } from '../utils/getTranslation';
import { MarkdownPreview } from './MarkdownPreview';

interface LocalizedInputProps {
  label: string;
  value: LocalizedText | undefined;
  languages: string[];
  onChange: (value: LocalizedText) => void;
  disabled: boolean;
  multiline?: boolean;
  /** Shows the text as editors will see it in the popover. */
  markdown?: boolean;
  hint?: string;
}

/** One input per language; Markdown texts also show their rendered preview. */
export const LocalizedInput = ({
  label,
  value,
  languages,
  onChange,
  disabled,
  multiline = false,
  markdown = false,
  hint,
}: LocalizedInputProps) => {
  const { formatMessage } = useIntl();
  return (
    <Flex direction="column" alignItems="stretch" gap={3}>
      {languages.map((language) => {
        const text = value?.[language] ?? '';
        const change = (next: string) => onChange({ ...value, [language]: next });
        return (
          <Flex key={language} direction="column" alignItems="stretch" gap={2}>
            <Field.Root hint={hint}>
              <Field.Label>{`${label} (${language})`}</Field.Label>
              {multiline ? (
                <Textarea
                  value={text}
                  disabled={disabled}
                  onChange={(event: React.ChangeEvent<HTMLTextAreaElement>) =>
                    change(event.target.value)
                  }
                />
              ) : (
                <TextInput
                  value={text}
                  disabled={disabled}
                  onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
                    change(event.target.value)
                  }
                />
              )}
              <Field.Hint />
            </Field.Root>
            {markdown && text.trim() ? (
              <MarkdownPreview
                text={text}
                label={formatMessage(
                  { id: getTranslation('builder.previewOf'), defaultMessage: 'Preview of {label}' },
                  { label: `${label} (${language})` }
                )}
              />
            ) : null}
          </Flex>
        );
      })}
    </Flex>
  );
};
