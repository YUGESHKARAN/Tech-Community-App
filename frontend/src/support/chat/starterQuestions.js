export const STARTER_QUESTIONS_NOTE =
  "Examples to be confirmed against published documents.";

const sharedQuestions = [
  "How long does the registration code last?",
  "How do I bookmark a post?",
  "Who can create an event?",
];

export const STARTER_QUESTIONS = {
  student: sharedQuestions,
  coordinator: sharedQuestions,
  admin: ["What can an admin do?", "How do I see analytics?"],
  director: ["How long does a tenant impersonation session last?"],
};

export const getStarterQuestions = (role) =>
  STARTER_QUESTIONS[role] || sharedQuestions;
