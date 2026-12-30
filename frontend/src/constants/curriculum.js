export const SUBJECTS = [
  "Physics",
  "Chemistry",
  "Mathematics",
  "Biology",
  "Computer Science",
  "Astronomy & Earth",
];

export const GRADE_LEVELS = [
  { value: "Primary School (Grades 1-5)", label: "Primary (Grades 1–5)" },
  { value: "Middle School (Grades 6-8)", label: "Middle (Grades 6–8)" },
  { value: "High School (Grades 9-10)", label: "High School (Grades 9–10)" },
  { value: "Higher Secondary (Grades 11-12)", label: "Higher Sec (Grades 11–12)" },
  { value: "Graduation (B.Sc./B.Tech)", label: "Graduation (B.Sc. / B.Tech)" },
];

export const LANGUAGES = [
  { value: "English", label: "English", display: "English", locale: "en-IN" },
  { value: "Hindi", label: "हिंदी (Hindi)", display: "हिंदी", locale: "hi-IN" },
  { value: "Marathi", label: "मराठी (Marathi)", display: "मराठी", locale: "mr-IN" },
];

export const LANG_LABELS = Object.fromEntries(
  LANGUAGES.map((lang) => [lang.value, lang.display])
);

export const LANG_LOCALES = Object.fromEntries(
  LANGUAGES.map((lang) => [lang.value, lang.locale])
);

export const STARTER_PROMPTS = [
  {
    subject: "Physics",
    title: "Newton's three laws with everyday examples",
    prompt: "Explain Newton's three laws of motion with everyday examples.",
  },
  {
    subject: "Chemistry",
    title: "Balance chemical equations step by step",
    prompt:
      "How do I balance chemical equations? Walk me through an example step by step.",
  },
  {
    subject: "Mathematics",
    title: "Solve 2x² − 5x − 3 = 0 with steps",
    prompt:
      "Solve the quadratic equation 2x^2 - 5x - 3 = 0 using the quadratic formula.",
  },
  {
    subject: "Biology",
    title: "How photosynthesis works inside plant cells",
    prompt:
      "Explain how photosynthesis works inside a plant cell, including the chemical equation.",
  },
];

export const DEFAULT_SUBJECT = "Physics";
export const DEFAULT_GRADE = "High School (Grades 9-10)";
export const DEFAULT_LANGUAGE = "English";
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
