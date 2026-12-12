/**
 * Interface text, one dictionary per locale. English is the reference: the
 * Italian dictionary must have exactly the same shape (checked by the type).
 * Course content (glosses, prompts, answers) is translated in /content/i18n.
 */
import type { Locale } from './locales.ts';

const en = {
  site: {
    tagline: 'A Greek course that forgets, unless you remember it.',
    /** Search and sharing: the home page's <title> and description. */
    homeTitle: 'Alphameros · Learn Ancient Greek, free',
    description:
      'A free Ancient Greek course for beginners: the alphabet, then Homeric words, with Erasmian pronunciation and transliteration. Words fade unless you review them. No account needed.',
    nav: 'Main',
    tabs: { learn: 'Learn', words: 'Words', account: 'Account' },
    language: 'Language',
    footer: {
      project: ['An ', ' project by ', ''] as readonly [string, string, string],
      pronunciation: 'Erasmian pronunciation',
      partOf: 'Part of',
      madeBy: 'Made by',
      privacy: 'Privacy',
      licenses: 'Code MIT · Content CC BY-SA 4.0',
    },
  },
  home: {
    lead: 'Ancient Greek has no native speakers left. Here you are one of its last: every word you learn stays alive only while you use it. Leave it alone and it fades, like ink on an old sheet. Come back and it returns.',
    quote: 'Sing, goddess, the wrath (Iliad 1.1)',
    start:
      'Start with the alphabet, no account needed. Pronunciation follows the Erasmian convention, and every Greek word comes with a Latin transliteration.',
    startAlphabet: 'Start with the alphabet',
    allLessons: 'See all lessons',
    welcomeBack: 'Welcome back. Your words are waiting where you left them.',
    resume: (order: number, title: string) => `Resume: lesson ${order} · ${title}`,
    allDone:
      'You have finished every lesson written so far. Keep your words alive while the next ones arrive.',
    reviewWords: 'Review your words',
    disclaimer:
      'Alphameros is a personal, experimental project with no academic pretensions: an introduction to Ancient Greek rather than a certified course. It does not replace a real course of study.',
  },
  learn: {
    title: 'Lessons',
    description:
      'All the lessons of the Alphameros Ancient Greek course, from the alphabet to the first words of Homer. Short exercises, no account needed.',
    lessonDescription: (order: number, title: string, objectives: string) =>
      `Ancient Greek, lesson ${order}: ${title}. ${objectives}. A short, free interactive lesson.`,
    hello: 'hello',
    upcoming: {
      title: 'Coming next',
      hint: 'The course grows a stage at a time. These lessons are not written yet: this is where they lead.',
      stage: (n: number, title: string) => `Stage ${n} · ${title}`,
      lessons: (from: number, to: number) =>
        from === to ? `Lesson ${from}` : `Lessons ${from}–${to}`,
      reading: 'Final reading',
    },
    noScript: 'The exercises need JavaScript.',
    backToLessons: 'Back to lessons',
  },
  words: {
    title: 'Your words',
    intro:
      'Every letter and word you have met, faintest first. A word stays vivid for a while after you review it, then starts to fade, and so do its letters. Reviewing it brings it back, and each time it lasts longer. Touch and hold a faded word to read it whole.',
  },
  loading: 'Loading…',
  lessonList: {
    letters: 'letters',
    words: 'words',
    alive: (pct: number) => `${pct}% alive`,
    seen: (seen: number, total: number) => `${seen} of ${total} seen`,
    done: 'Done',
    start: 'Start',
    fading: (n: number) => `${n} ${n === 1 ? 'item is' : 'items are'} fading`,
    fadingHint: 'Go back to them before they are gone.',
    seeThem: 'Review them',
    guest: 'You are learning as a guest: progress is kept only in this browser.',
    createAccount: 'Create an account',
    toKeepIt: 'to keep it.',
  },
  lesson: {
    leave: 'Leave lesson',
    progress: 'Lesson progress',
    mute: 'Mute sounds',
    eyebrow: (order: number, title: string) => `Lesson ${order} · ${title}`,
    unavailable: 'This exercise type is not available yet.',
    skip: 'Skip',
    complete: (title: string) => `${title}, complete`,
    score: (right: number, total: number) =>
      `${right} of ${total} answers right. What you learned is alive in your memory now. Left alone, it will begin to fade in a day or two.`,
    items: 'Items in this lesson',
    weak: (n: number): string =>
      n === 1
        ? 'needs another look: it will fade first.'
        : 'need another look: they will fade first.',
    redo: (n: number): string =>
      n === 1 ? 'Redo the exercise you got wrong' : `Redo the ${n} exercises you got wrong`,
    redoEyebrow: (order: number) => `Lesson ${order} · Your mistakes, again`,
    keepTitle: 'Keep what you learned',
    keepText:
      'Right now your progress lives only in this browser. A free account keeps it, on any device. Just an email: no password.',
    createAccount: 'Create an account',
    next: (title: string) => `Next: ${title}`,
    yourWords: 'Your words',
    allLessons: 'All lessons',
    intro: {
      eyebrow: (order: number, exercises: number) => `Lesson ${order} · ${exercises} exercises`,
      objectives: 'In this lesson',
      meet: 'You will meet',
      letters: 'Letters in this lesson',
      words: 'Words in this lesson',
      derivatives: 'In English',
      patterns: 'Grammar in this lesson',
      start: 'Start the lesson',
    },
  },
  review: {
    title: 'Review',
    description: 'Bring back the words that are fading.',
    objective: 'Bring back what is fading',
    eyebrow: 'Review · faintest first',
    redoEyebrow: 'Review · Your mistakes, again',
    meaning: 'What does this word mean?',
    sound: 'Which sound is this letter?',
    form: (title: string) => `${title}: which form is this?`,
    nothingTitle: 'Nothing is fading',
    nothing:
      'Every word you have met is still alive. Come back in a day or two, or learn something new.',
    empty: 'You have not met any words yet.',
    start: 'Start the first lesson',
    cta: (n: number) => `Review ${n}`,
    ctaText: 'Five minutes brings them back.',
  },
  pwa: {
    offline: 'Offline. Your answers are saved here and sync later.',
    update: 'A new version of Alphameros is ready.',
    reload: 'Reload',
  },
  exercise: {
    continue: 'Continue',
    matchHint: 'Choose a Greek item, then its match.',
    greek: 'Greek',
    matches: 'Matches',
    allMatched: 'All matched.',
    allMatchedClean: 'All matched, no mistakes.',
    notThis: (greek: string, answer: string) => `${greek} is not “${answer}”. Try another.`,
    answers: 'Answers',
    correctAnswer: 'Correct answer',
    wrongAnswer: 'Your answer, wrong',
    right: 'Right.',
    notQuite: (answer: string) => `Not quite: ${answer}`,
    breakdown: 'Words in this sentence',
    showTranslit: 'Show transliteration',
  },
  wordList: {
    hold: 'faded: touch and hold, or press Enter, to read it',
    filter: 'Filter',
    filters: {
      all: 'All',
      fading: 'Fading',
      letters: 'Letters',
      words: 'Words',
      patterns: 'Grammar',
    },
    letter: 'letter',
    empty: 'No words yet.',
    startFirst: 'Start the first lesson',
    nothing: 'Nothing here: everything is vivid.',
    list: 'Your words, faintest first',
    states: { vivid: 'Vivid', fading: 'Fading', faint: 'Faint', 'almost-gone': 'Almost gone' },
    reviewed: (when: string) => `reviewed ${when}`,
    fadesIn: (when: string) => `starts fading ${when}`,
  },
  theme: {
    title: 'Appearance',
    labels: { system: 'System', light: 'Light', dark: 'Dark' },
    hint: 'System follows your device. The choice is saved in this browser.',
  },
  sound: {
    title: 'Sounds',
    on: 'On',
    off: 'Off',
    hint: 'A soft chime for right answers, a low tone for wrong ones. Saved in this browser.',
  },
  account: {
    title: 'Account',
    errors: {
      INVALID_TOKEN: 'That sign-in link is invalid or has already been used. Ask for a new one.',
      EXPIRED_TOKEN: 'That sign-in link has expired. Ask for a new one.',
    } as Record<string, string>,
    signInFailed: 'Sign-in failed. Please try again.',
    pronunciationTitle: 'Pronunciation',
    pronunciation:
      'Erasmian, the convention most schools teach. It is a teaching convention, not a claim about how Greek sounded at any one time.',
    signInTitle: 'Sign in or create an account',
    sent: [
      'Check your inbox: we sent a sign-in link to ',
      '. It works once and expires in 15 minutes.',
    ] as readonly [string, string],
    noPassword: 'We email you a link that signs you in. No password.',
    guestComes: ' Your guest progress on this device comes with you.',
    email: 'Email',
    emailPlaceholder: 'you@example.com',
    sending: 'Sending…',
    sendLink: 'Email me a sign-in link',
    sendError: 'Could not send the link. Wait a minute and try again.',
    weKeep: 'We keep your email and your progress, nothing else.',
    privacy: 'Privacy',
    signedInAs: ['Signed in as ', '.'] as readonly [string, string],
    pending: (n: number) => ` ${n} review(s) waiting to sync.`,
    download: 'Download my data (JSON)',
    signOut: 'Sign out',
    deleteTitle: 'Delete my account',
    deleteText: [
      'This permanently deletes your account and all your progress from our server and this browser. It cannot be undone. Type ',
      ' to confirm.',
    ] as readonly [string, string],
    /** The word to type to confirm deletion. */
    deleteWord: 'delete',
    confirmation: 'Confirmation',
    deleteButton: 'Delete my account',
  },
};

export type Messages = typeof en;

const it: Messages = {
  site: {
    tagline: 'Un corso di greco che dimentica, se tu non lo ricordi.',
    homeTitle: 'Alphameros · Impara il greco antico, gratis',
    description:
      'Un corso gratuito di greco antico per principianti: l’alfabeto, poi le parole di Omero, con pronuncia erasmiana e traslitterazione. Le parole sbiadiscono se non le ripassi. Nessun account richiesto.',
    nav: 'Principale',
    tabs: { learn: 'Impara', words: 'Parole', account: 'Account' },
    language: 'Lingua',
    footer: {
      project: ['Un progetto ', ' di ', ''] as readonly [string, string, string],
      pronunciation: 'Pronuncia erasmiana',
      partOf: 'Parte di',
      madeBy: 'Realizzato da',
      privacy: 'Privacy',
      licenses: 'Codice MIT · Contenuti CC BY-SA 4.0',
    },
  },
  home: {
    lead: 'Il greco antico non ha più parlanti nativi. Qui tu sei uno degli ultimi: ogni parola che impari resta viva solo finché la usi. Se la lasci, sbiadisce, come l’inchiostro su un vecchio foglio. Se torni, ritorna.',
    quote: 'Canta, o dea, l’ira (Iliade 1.1)',
    start:
      'Comincia dall’alfabeto, senza bisogno di un account. La pronuncia segue la convenzione erasmiana e ogni parola greca è accompagnata dalla traslitterazione latina.',
    startAlphabet: 'Comincia dall’alfabeto',
    allLessons: 'Vedi tutte le lezioni',
    welcomeBack: 'Rieccoti. Le tue parole ti aspettano dove le hai lasciate.',
    resume: (order: number, title: string) => `Riprendi: lezione ${order} · ${title}`,
    allDone:
      'Hai finito tutte le lezioni scritte finora. Tieni vive le tue parole mentre arrivano le prossime.',
    reviewWords: 'Ripassa le tue parole',
    disclaimer:
      'Alphameros è un progetto personale e sperimentale, senza pretese accademiche, pensato per chi cerca un’introduzione al greco antico. Non sostituisce un vero percorso di studi.',
  },
  learn: {
    title: 'Lezioni',
    description:
      'Tutte le lezioni del corso di greco antico Alphameros, dall’alfabeto alle prime parole di Omero. Esercizi brevi, senza account.',
    lessonDescription: (order: number, title: string, objectives: string) =>
      `Greco antico, lezione ${order}: ${title}. ${objectives}. Una lezione interattiva breve e gratuita.`,
    hello: 'salve',
    upcoming: {
      title: 'In arrivo',
      hint: 'Il corso cresce uno stadio alla volta. Queste lezioni non sono ancora scritte: ecco dove portano.',
      stage: (n: number, title: string) => `Stadio ${n} · ${title}`,
      lessons: (from: number, to: number) =>
        from === to ? `Lezione ${from}` : `Lezioni ${from}–${to}`,
      reading: 'Lettura finale',
    },
    noScript: 'Gli esercizi richiedono JavaScript.',
    backToLessons: 'Torna alle lezioni',
  },
  words: {
    title: 'Le tue parole',
    intro:
      'Ogni lettera e parola che hai incontrato, dalla più sbiadita. Dopo un ripasso una parola resta vivida per un po’, poi comincia a sbiadire, e con lei le sue lettere. Ripassarla la riporta indietro, e ogni volta dura di più. Tieni premuta una parola sbiadita per leggerla intera.',
  },
  loading: 'Caricamento…',
  lessonList: {
    letters: 'lettere',
    words: 'parole',
    alive: (pct: number) => `${pct}% viva`,
    seen: (seen: number, total: number) => `${seen} su ${total} viste`,
    done: 'Fatta',
    start: 'Inizia',
    fading: (n: number) =>
      n === 1 ? '1 elemento sta sbiadendo' : `${n} elementi stanno sbiadendo`,
    fadingHint: 'Ripassali prima che scompaiano.',
    seeThem: 'Ripassali',
    guest: 'Stai imparando come ospite: i progressi restano solo in questo browser.',
    createAccount: 'Crea un account',
    toKeepIt: 'per conservarli.',
  },
  lesson: {
    leave: 'Esci dalla lezione',
    progress: 'Avanzamento della lezione',
    mute: 'Disattiva i suoni',
    eyebrow: (order: number, title: string) => `Lezione ${order} · ${title}`,
    unavailable: 'Questo tipo di esercizio non è ancora disponibile.',
    skip: 'Salta',
    complete: (title: string) => `${title}: completata`,
    score: (right: number, total: number) =>
      `${right} risposte giuste su ${total}. Ciò che hai imparato ora è vivo nella tua memoria. Se lo lasci, comincerà a sbiadire in un giorno o due.`,
    items: 'Elementi di questa lezione',
    weak: (n: number) =>
      n === 1 ? 'va rivisto: sbiadirà per primo.' : 'vanno rivisti: sbiadiranno per primi.',
    redo: (n: number) =>
      n === 1 ? 'Rifai l’esercizio sbagliato' : `Rifai i ${n} esercizi sbagliati`,
    redoEyebrow: (order: number) => `Lezione ${order} · Di nuovo i tuoi errori`,
    keepTitle: 'Conserva ciò che hai imparato',
    keepText:
      'Per ora i tuoi progressi vivono solo in questo browser. Un account gratuito li conserva, su qualsiasi dispositivo. Basta un’email: nessuna password.',
    createAccount: 'Crea un account',
    next: (title: string) => `Prossima: ${title}`,
    yourWords: 'Le tue parole',
    allLessons: 'Tutte le lezioni',
    intro: {
      eyebrow: (order: number, exercises: number) => `Lezione ${order} · ${exercises} esercizi`,
      objectives: 'In questa lezione',
      meet: 'Incontrerai',
      letters: 'Lettere di questa lezione',
      words: 'Parole di questa lezione',
      derivatives: 'In italiano',
      patterns: 'Grammatica di questa lezione',
      start: 'Inizia la lezione',
    },
  },
  review: {
    title: 'Ripasso',
    description: 'Riporta in vita le parole che stanno sbiadendo.',
    objective: 'Riportare in vita ciò che sbiadisce',
    eyebrow: 'Ripasso · dalla più sbiadita',
    redoEyebrow: 'Ripasso · Di nuovo i tuoi errori',
    meaning: 'Che cosa significa questa parola?',
    sound: 'Che suono ha questa lettera?',
    form: (title: string) => `${title}: che forma è questa?`,
    nothingTitle: 'Niente sta sbiadendo',
    nothing:
      'Ogni parola che hai incontrato è ancora viva. Torna fra un giorno o due, oppure impara qualcosa di nuovo.',
    empty: 'Non hai ancora incontrato nessuna parola.',
    start: 'Inizia la prima lezione',
    cta: (n: number) => `Ripassa ${n}`,
    ctaText: 'Cinque minuti le riportano in vita.',
  },
  pwa: {
    offline: 'Sei offline. Le risposte restano salvate qui e si sincronizzano dopo.',
    update: 'È pronta una nuova versione di Alphameros.',
    reload: 'Ricarica',
  },
  exercise: {
    continue: 'Continua',
    matchHint: 'Scegli un elemento greco, poi il suo abbinamento.',
    greek: 'Greco',
    matches: 'Abbinamenti',
    allMatched: 'Tutto abbinato.',
    allMatchedClean: 'Tutto abbinato, senza errori.',
    notThis: (greek: string, answer: string) => `${greek} non è «${answer}». Prova un’altra.`,
    answers: 'Risposte',
    correctAnswer: 'Risposta giusta',
    wrongAnswer: 'La tua risposta, sbagliata',
    right: 'Giusto.',
    notQuite: (answer: string) => `Non proprio: ${answer}`,
    breakdown: 'Parole di questa frase',
    showTranslit: 'Mostra la traslitterazione',
  },
  wordList: {
    hold: 'sbiadita: tieni premuto, o premi Invio, per leggerla',
    filter: 'Filtro',
    filters: {
      all: 'Tutte',
      fading: 'Sbiadite',
      letters: 'Lettere',
      words: 'Parole',
      patterns: 'Grammatica',
    },
    letter: 'lettera',
    empty: 'Ancora nessuna parola.',
    startFirst: 'Inizia la prima lezione',
    nothing: 'Niente qui: è tutto vivido.',
    list: 'Le tue parole, dalla più sbiadita',
    states: {
      vivid: 'Vivida',
      fading: 'Sbiadisce',
      faint: 'Sbiadita',
      'almost-gone': 'Quasi persa',
    },
    reviewed: (when: string) => `ripassata ${when}`,
    fadesIn: (when: string) => `comincia a sbiadire ${when}`,
  },
  theme: {
    title: 'Aspetto',
    labels: { system: 'Sistema', light: 'Chiaro', dark: 'Scuro' },
    hint: 'Sistema segue il tuo dispositivo. La scelta è salvata in questo browser.',
  },
  sound: {
    title: 'Suoni',
    on: 'Attivi',
    off: 'Disattivati',
    hint: 'Un suono leggero per le risposte giuste, un tono basso per quelle sbagliate. Salvato in questo browser.',
  },
  account: {
    title: 'Account',
    errors: {
      INVALID_TOKEN: 'Questo link di accesso non è valido o è già stato usato. Chiedine uno nuovo.',
      EXPIRED_TOKEN: 'Questo link di accesso è scaduto. Chiedine uno nuovo.',
    },
    signInFailed: 'Accesso non riuscito. Riprova.',
    pronunciationTitle: 'Pronuncia',
    pronunciation:
      'Erasmiana, la convenzione insegnata nella maggior parte delle scuole. È una convenzione didattica, non una tesi su come suonasse il greco in un’epoca precisa.',
    signInTitle: 'Accedi o crea un account',
    sent: [
      'Controlla la posta: abbiamo inviato un link di accesso a ',
      '. Funziona una sola volta e scade dopo 15 minuti.',
    ] as readonly [string, string],
    noPassword: 'Ti inviamo per email un link che ti fa accedere. Nessuna password.',
    guestComes: ' I progressi da ospite su questo dispositivo vengono con te.',
    email: 'Email',
    emailPlaceholder: 'tu@esempio.it',
    sending: 'Invio…',
    sendLink: 'Inviami un link di accesso',
    sendError: 'Impossibile inviare il link. Aspetta un minuto e riprova.',
    weKeep: 'Conserviamo la tua email e i tuoi progressi, nient’altro.',
    privacy: 'Privacy',
    signedInAs: ['Accesso effettuato come ', '.'] as readonly [string, string],
    pending: (n: number) =>
      n === 1
        ? ' 1 ripasso in attesa di sincronizzazione.'
        : ` ${n} ripassi in attesa di sincronizzazione.`,
    download: 'Scarica i miei dati (JSON)',
    signOut: 'Esci',
    deleteTitle: 'Elimina il mio account',
    deleteText: [
      'Questa operazione elimina per sempre il tuo account e tutti i tuoi progressi dal nostro server e da questo browser. Non si può annullare. Scrivi ',
      ' per confermare.',
    ] as readonly [string, string],
    deleteWord: 'elimina',
    confirmation: 'Conferma',
    deleteButton: 'Elimina il mio account',
  },
};

export const MESSAGES: Record<Locale, Messages> = { en, it };

export function messages(locale: Locale): Messages {
  return MESSAGES[locale];
}
