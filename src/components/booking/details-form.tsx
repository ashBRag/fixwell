import { CircleAlert, Mail, User, type LucideIcon } from "lucide-react";
import type { FormEvent, RefObject } from "react";
import {
  DETAIL_MESSAGES,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  nameHasDigit,
} from "@/lib/customer-details";

export type DetailsField = "name" | "email";
export type DetailsErrors = Partial<Record<DetailsField, string>>;

interface Props {
  readonly name: string;
  readonly email: string;
  readonly errors: DetailsErrors;
  readonly onChange: (field: DetailsField, value: string) => void;
  readonly onBlur: (field: DetailsField) => void;
  readonly onSubmit: () => void;
  readonly nameRef: RefObject<HTMLInputElement | null>;
  readonly emailRef: RefObject<HTMLInputElement | null>;
}

/** The submit button lives in the summary panel (form= attribute), so Enter still submits. */
export const DETAILS_FORM_ID = "details-form";

export function DetailsForm({
  name,
  email,
  errors,
  onChange,
  onBlur,
  onSubmit,
  nameRef,
  emailRef,
}: Props) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit();
  }

  return (
    <form id={DETAILS_FORM_ID} noValidate onSubmit={handleSubmit} className="max-w-md space-y-5">
      <TextField
        id="customer-name"
        icon={User}
        label="Full name"
        placeholder="e.g. Priya Sharma"
        value={name}
        error={errors.name}
        autoComplete="name"
        inputRef={nameRef}
        onChange={(value) => onChange("name", value)}
        onBlur={() => onBlur("name")}
      />
      <TextField
        id="customer-email"
        icon={Mail}
        label="Email address"
        placeholder="e.g. priya@example.com"
        type="email"
        inputMode="email"
        value={email}
        error={errors.email}
        autoComplete="email"
        inputRef={emailRef}
        onChange={(value) => onChange("email", value)}
        onBlur={() => onBlur("email")}
      />
    </form>
  );
}

interface TextFieldProps {
  readonly id: string;
  readonly icon: LucideIcon;
  readonly label: string;
  /** A sample value only; the label above always says what the field is. */
  readonly placeholder: string;
  readonly value: string;
  readonly error: string | undefined;
  readonly type?: "text" | "email";
  readonly inputMode?: "text" | "email";
  readonly autoComplete: string;
  readonly inputRef: RefObject<HTMLInputElement | null>;
  readonly onChange: (value: string) => void;
  readonly onBlur: () => void;
}

function TextField({
  id,
  icon: Icon,
  label,
  placeholder,
  value,
  error,
  type = "text",
  inputMode,
  autoComplete,
  inputRef,
  onChange,
  onBlur,
}: TextFieldProps) {
  const errorId = `${id}-error`;
  return (
    <div>
      {/* The asterisk is CSS-only: screen readers get aria-required instead. */}
      <label
        htmlFor={id}
        className="after:text-signal block font-bold after:ml-1 after:content-['*']"
      >
        {label}
      </label>
      <div className="relative mt-2">
        <Icon
          aria-hidden="true"
          className="text-muted pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2"
        />
        <input
          ref={inputRef}
          id={id}
          name={id}
          type={type}
          inputMode={inputMode}
          autoComplete={autoComplete}
          spellCheck={false}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          placeholder={placeholder}
          aria-required="true"
          aria-describedby={error ? errorId : undefined}
          className="border-line-strong bg-paper text-ink placeholder:text-muted hover:border-ink/60 focus-visible:border-ink aria-invalid:border-signal aria-invalid:bg-signal-wash block min-h-12 w-full rounded-lg border-2 pr-3.5 pl-11 text-base transition-colors outline-none"
        />
      </div>
      {error ? (
        <p id={errorId} className="text-signal mt-2 flex items-start gap-2 text-sm font-bold">
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Mirrors the server's rules for instant feedback; the server still decides. */
export function validateDetails(name: string, email: string): DetailsErrors {
  const errors: DetailsErrors = {};
  const trimmedName = name.trim();
  const trimmedEmail = email.trim();
  if (!trimmedName) errors.name = DETAIL_MESSAGES.nameMissing;
  else if (trimmedName.length > NAME_MAX_LENGTH) errors.name = DETAIL_MESSAGES.nameTooLong;
  else if (nameHasDigit(trimmedName)) errors.name = DETAIL_MESSAGES.nameInvalid;
  if (!trimmedEmail) errors.email = DETAIL_MESSAGES.emailMissing;
  else if (trimmedEmail.length > EMAIL_MAX_LENGTH) errors.email = DETAIL_MESSAGES.emailTooLong;
  else if (!EMAIL_PATTERN.test(trimmedEmail)) errors.email = DETAIL_MESSAGES.emailInvalid;
  return errors;
}
