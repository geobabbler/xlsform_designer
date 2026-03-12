import type {
  ChoiceList,
  Field,
  ProjectDoc,
  ValidationIssue,
  ValidatorResult
} from "./types.js";
import { isBlank, validFieldName, validateExpression } from "./utils.js";

function issue(
  severity: "error" | "warning",
  message: string,
  path: string,
  fieldId?: string
): ValidationIssue {
  return { severity, message, path, fieldId };
}

function validateForm(doc: ProjectDoc): ValidationIssue[] {
  const out: ValidationIssue[] = [];

  if (isBlank(doc.form.title)) {
    out.push(issue("error", "Form title is required.", "form.title"));
  }

  if (isBlank(doc.form.idString)) {
    out.push(issue("error", "Form ID string is required.", "form.idString"));
  }

  return out;
}

function validateChoices(choiceLists: ChoiceList[]): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const names = new Set<string>();

  choiceLists.forEach((list, listIndex) => {
    if (isBlank(list.name)) {
      out.push(issue("error", "Choice list name is required.", `choiceLists.${listIndex}.name`));
      return;
    }

    if (names.has(list.name)) {
      out.push(issue("error", `Duplicate choice list '${list.name}'.`, `choiceLists.${listIndex}.name`));
    }
    names.add(list.name);

    const itemNames = new Set<string>();
    list.items.forEach((item, itemIndex) => {
      if (isBlank(item.name)) {
        out.push(issue("error", "Choice value is required.", `choiceLists.${listIndex}.items.${itemIndex}.name`));
      }

      if (itemNames.has(item.name)) {
        out.push(
          issue(
            "error",
            `Duplicate choice value '${item.name}' in list '${list.name}'.`,
            `choiceLists.${listIndex}.items.${itemIndex}.name`
          )
        );
      }
      itemNames.add(item.name);

      if (isBlank(item.label)) {
        out.push(issue("warning", "Choice label is empty.", `choiceLists.${listIndex}.items.${itemIndex}.label`));
      }
    });
  });

  return out;
}

function validateFieldCommon(field: Field, index: number): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const base = `fields.${index}`;

  if (isBlank(field.name)) {
    out.push(issue("error", "Field name is required.", `${base}.name`, field.id));
  } else if (!validFieldName(field.name)) {
    out.push(
      issue(
        "error",
        "Field name must start with a letter and contain only letters, numbers, and underscores.",
        `${base}.name`,
        field.id
      )
    );
  }

  if (field.type !== "note" && isBlank(field.label)) {
    out.push(issue("error", "Field label is required.", `${base}.label`, field.id));
  }

  if (!validateExpression(field.relevant)) {
    out.push(issue("error", "Relevance expression is invalid.", `${base}.relevant`, field.id));
  }

  if (!validateExpression(field.constraint)) {
    out.push(issue("error", "Constraint expression is invalid.", `${base}.constraint`, field.id));
  }

  if (field.constraint.trim() && isBlank(field.constraintMessage)) {
    out.push(issue("warning", "Constraint message is recommended when constraint is set.", `${base}.constraintMessage`, field.id));
  }

  if ((field.type === "select_one" || field.type === "select_multiple") && isBlank(field.listName)) {
    out.push(issue("error", "Select question must reference a choice list.", `${base}.listName`, field.id));
  }

  return out;
}

function validateFieldUniqueness(fields: Field[]): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const names = new Map<string, string>();

  fields.forEach((field, index) => {
    if (isBlank(field.name)) {
      return;
    }

    const existing = names.get(field.name);
    if (existing) {
      out.push(issue("error", `Duplicate field name '${field.name}'.`, `fields.${index}.name`, field.id));
    } else {
      names.set(field.name, field.id);
    }
  });

  return out;
}

function validateSelectFieldChoices(doc: ProjectDoc): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const lists = new Set(doc.choiceLists.map((c) => c.name));

  doc.fields.forEach((field, index) => {
    if (field.type !== "select_one" && field.type !== "select_multiple") {
      return;
    }

    if (!lists.has(field.listName)) {
      out.push(
        issue(
          "error",
          `Choice list '${field.listName}' does not exist.`,
          `fields.${index}.listName`,
          field.id
        )
      );
    }
  });

  return out;
}

function validateGeometryLimit(fields: Field[]): ValidationIssue[] {
  const out: ValidationIssue[] = [];
  const geometryTypes = new Set(["geopoint", "geotrace", "geoshape"]);
  const geometryFields = fields
    .map((field, index) => ({ field, index }))
    .filter(({ field }) => geometryTypes.has(field.type));

  if (geometryFields.length <= 1) {
    return out;
  }

  for (let i = 1; i < geometryFields.length; i += 1) {
    const current = geometryFields[i];
    out.push(
      issue(
        "error",
        "Only one geometry field is allowed per form (geopoint, geotrace, or geoshape).",
        `fields.${current.index}.type`,
        current.field.id
      )
    );
  }

  return out;
}

export function validateProject(doc: ProjectDoc): ValidatorResult {
  const allIssues: ValidationIssue[] = [
    ...validateForm(doc),
    ...validateChoices(doc.choiceLists),
    ...doc.fields.flatMap((field, index) => validateFieldCommon(field, index)),
    ...validateFieldUniqueness(doc.fields),
    ...validateSelectFieldChoices(doc),
    ...validateGeometryLimit(doc.fields)
  ];

  return {
    errors: allIssues.filter((item) => item.severity === "error"),
    warnings: allIssues.filter((item) => item.severity === "warning")
  };
}
