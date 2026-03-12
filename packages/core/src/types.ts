export const PROJECT_VERSION = "1.0.0";

export type FieldType =
  | "text"
  | "integer"
  | "decimal"
  | "date"
  | "time"
  | "geopoint"
  | "geotrace"
  | "geoshape"
  | "select_one"
  | "select_multiple"
  | "note"
  | "image"
  | "barcode";

export type NonSelectFieldType = Exclude<FieldType, "select_one" | "select_multiple">;

export interface ChoiceItem {
  id: string;
  name: string;
  label: string;
}

export interface ChoiceList {
  id: string;
  name: string;
  items: ChoiceItem[];
}

export interface FormMeta {
  title: string;
  idString: string;
  versionTag: string;
  defaultLanguage: string;
}

export interface FieldCommon {
  id: string;
  name: string;
  label: string;
  hint: string;
  required: boolean;
  relevant: string;
  constraint: string;
  constraintMessage: string;
  defaultValue: string;
}

export interface FieldBase extends FieldCommon {
  type: NonSelectFieldType;
}

export interface SelectField extends FieldCommon {
  type: "select_one" | "select_multiple";
  listName: string;
  appearance?: string;
}

export type Field = FieldBase | SelectField;

export interface ProjectDoc {
  version: string;
  form: FormMeta;
  fields: Field[];
  choiceLists: ChoiceList[];
  meta: {
    createdAt: string;
    updatedAt: string;
  };
}

export type ValidationSeverity = "error" | "warning";

export interface ValidationIssue {
  severity: ValidationSeverity;
  message: string;
  fieldId?: string;
  path: string;
}

export interface ValidatorResult {
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
}

export interface XlsformWorkbook {
  survey: Array<Record<string, string>>;
  choices: Array<Record<string, string>>;
  settings: Array<Record<string, string>>;
}
