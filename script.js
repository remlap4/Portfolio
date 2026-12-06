'use strict';

// Project overviews
// Enhance the native details with a dialog; without JS, they expand inline.
const projectDialog = document.querySelector('#project-dialog');
const dialogContent = document.querySelector('#dialog-content');
if (typeof projectDialog.showModal === 'function') {
  document.querySelectorAll('.project-details').forEach((details) => {
    details.querySelector('summary').addEventListener('click', (event) => {
      event.preventDefault();
      // Copy rather than move the overview so the original card stays intact.
      const content = details.querySelector('.project-body').cloneNode(true);
      content.querySelector('h2').id = 'dialog-title';
      dialogContent.replaceChildren(content);
      projectDialog.showModal();
      projectDialog.scrollTop = 0;
      document.body.classList.add('modal-open');
    });
  });
  document.querySelector('.close-dialog').addEventListener('click', () => projectDialog.close());
  projectDialog.addEventListener('close', () => document.body.classList.remove('modal-open'));
  projectDialog.addEventListener('click', (event) => {
    // Backdrop clicks target the dialog too. Only close outside its bounds.
    const rect = projectDialog.getBoundingClientRect();
    if (
      event.target === projectDialog &&
      (event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom)
    )
      projectDialog.close();
  });
}

// Resume dropdown: close on outside clicks or Escape.
const resumeMenu = document.querySelector('.resume-menu');
document.addEventListener('click', (event) => {
  if (!resumeMenu.contains(event.target)) resumeMenu.open = false;
});
resumeMenu.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    resumeMenu.open = false;
    resumeMenu.querySelector('summary').focus();
  }
});

// Quiz content. `correct` is the zero-based index in the answers array.
const questionBank = [
  {
    question: 'Which method performed better in my reported highly non-IID experiment?',
    answers: ['FedAvg', 'FedProx', 'They tied'],
    correct: 1,
    explanation:
      'FedProx reached 70% accuracy compared with 55% for FedAvg in that experimental setting.',
  },
  {
    question: 'Why can retail sportsbook odds differ from the true probabilities?',
    answers: [
      'Any difference must be a pricing mistake',
      'Maximizing profit doesn’t always mean offering the most accurate odds',
      'Odds reflect only how much money has been bet on each side',
    ],
    correct: 1,
    explanation:
      'Sportsbooks price for profit, accounting for customer betting behavior and their exposure—not just outcome probabilities.',
  },
  {
    question:
      'Why compare raw pixels with HOG, LBP, and facial action units in my expression-recognition research?',
    answers: [
      'To investigate how the choice of input representation affects classification performance',
      'To establish that more preprocessing always improves accuracy',
      'To show that expression recognition and Alzheimer’s diagnosis are equivalent',
    ],
    correct: 0,
    explanation:
      'I compared input representations under a common experimental protocol to evaluate their effect on facial-expression classification. More preprocessing is not necessarily better.',
  },
  {
    question:
      'Why did my fault-risk system consider how connections were linked, rather than evaluating each connection in isolation?',
    answers: [
      'Connections sharing infrastructure always fail at the same time',
      'Network structure makes historical measurements unnecessary',
      'Several degrading connections may point to a shared upstream fault',
    ],
    correct: 2,
    explanation:
      'Network-topology features helped identify shared upstream problems alongside measurements and change-detection signals.',
  },
  {
    question:
      'Why did I test my optimized matching engine against a separate, simpler reference engine?',
    answers: [
      'Both engines should process commands at the same speed',
      'Faster processing isn’t useful if an optimization changes which orders execute',
      'Matching results prove the optimized engine has no possible bugs',
    ],
    correct: 1,
    explanation:
      'Randomized differential testing compared behavior against an independent implementation, helping catch correctness errors that benchmarks alone wouldn’t reveal.',
  },
];
const quizContent = document.querySelector('#quiz-content');
let questions = [];
let current = 0;
let score = 0;

// Include all questions, shuffling their order for each attempt.
function startQuiz(focus = false) {
  questions = [...questionBank];
  for (let i = questions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [questions[i], questions[j]] = [questions[j], questions[i]];
  }
  current = 0;
  score = 0;
  renderQuestion(focus);
}

function renderQuestion(focus) {
  const q = questions[current];
  quizContent.innerHTML = `
    <p class="progress"></p>
    <h3 tabindex="-1" id="question-title"></h3>
    <div class="answers" role="group" aria-labelledby="question-title"></div>
    <p class="feedback" role="status"></p>
  `;
  quizContent.querySelector('.progress').textContent =
    `Question ${current + 1} of ${questions.length}`;
  const title = quizContent.querySelector('h3');
  title.textContent = q.question;
  // Prevent repeated clicks from counting the same question more than once.
  let answered = false;
  q.answers.forEach((answer, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'answer';
    button.textContent = answer;
    button.addEventListener('click', () => {
      if (answered) return;
      answered = true;
      if (index === q.correct) score++;
      quizContent.querySelectorAll('.answer').forEach((option, i) => {
        option.disabled = true;
        if (i === q.correct) option.classList.add('correct');
      });
      if (index !== q.correct) button.classList.add('incorrect');
      quizContent.querySelector('.feedback').textContent =
        `${index === q.correct ? 'Exactly! ' : 'Not quite. '}${q.explanation}`;
      const next = document.createElement('button');
      next.type = 'button';
      next.className = 'quiz-next';
      next.textContent = current === questions.length - 1 ? 'See my score →' : 'Next question →';
      next.addEventListener('click', () => {
        current++;
        if (current < questions.length) renderQuestion(true);
        else finishQuiz();
      });
      quizContent.append(next);
      // Keep keyboard users on an enabled control after answers are locked.
      next.focus({ preventScroll: true });
    });
    quizContent.querySelector('.answers').append(button);
  });
  if (focus) title.focus({ preventScroll: true });
}

function finishQuiz() {
  quizContent.innerHTML = `
    <p class="progress">All done</p>
    <h3 tabindex="-1"></h3>
    <p class="feedback"></p>
    <button type="button" class="quiz-restart">Try again ↻</button>
  `;
  quizContent.querySelector('h3').textContent =
    `${score} / ${questions.length} — thanks for taking a look.`;
  quizContent.querySelector('.feedback').textContent =
    score === questions.length
      ? 'You’ve officially read more than the headings.'
      : 'The project overviews have the details if you’re curious.';
  quizContent.querySelector('.quiz-restart').addEventListener('click', () => startQuiz(true));
  quizContent.querySelector('h3').focus({ preventScroll: true });
}
// Prepare the first round without opening the quiz or moving focus.
startQuiz();
