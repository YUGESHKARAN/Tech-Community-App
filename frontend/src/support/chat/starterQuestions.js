const directorQuestions = [
  "how long does tenant impersonation stay active?",
  "what can i check in the Director console?",
];

export const STARTER_QUESTIONS = {
  student: [
    "how long does the signup code last?",
    "who's allowed to create an event?",
    "how do i bookmark a post to read later?",
  ],
  coordinator: [
    "how long is the registration code good for?",
    "who can set up a new event?",
    "where do i find posts i've saved?",
    "can i make an announcement for my community?",
  ],
  admin: [
    "how do i see analytics?",
    "what can i do in the Control Panel?",
  ],
  director: directorQuestions,
  super_director: directorQuestions,
  readonly_director: directorQuestions,
};

export const getStarterQuestions = (role) =>
  Object.prototype.hasOwnProperty.call(STARTER_QUESTIONS, role)
    ? STARTER_QUESTIONS[role]
    : STARTER_QUESTIONS.student;
