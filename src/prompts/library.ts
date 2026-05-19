import type { Prompt, PromptCategory, TrainingFocus } from '@/types';

const p = (
  id: string,
  text: string,
  category: PromptCategory,
  focusTags: TrainingFocus[]
): Prompt => ({ id, text, category, focusTags });

export const PROMPTS: Prompt[] = [
  // ── Interviews ──────────────────────────────────────────────────────────────
  p('i01', 'Tell me about yourself in 90 seconds.', 'interviews', ['interviews']),
  p('i02', 'Describe a time you failed and what you learned from it.', 'interviews', ['interviews', 'confidence']),
  p('i03', 'Why are you the right person for this role?', 'interviews', ['interviews']),
  p('i04', 'Walk me through a project you are proud of.', 'interviews', ['interviews', 'presentations']),
  p('i05', 'Describe a conflict with a colleague and how you resolved it.', 'interviews', ['interviews']),
  p('i06', 'What is your biggest weakness, and what are you doing about it?', 'interviews', ['interviews', 'confidence']),
  p('i07', 'Tell me about a time you had to adapt quickly to a change.', 'interviews', ['interviews']),
  p('i08', 'Where do you see yourself in five years?', 'interviews', ['interviews', 'confidence']),
  p('i09', 'Describe a situation where you led without authority.', 'interviews', ['interviews', 'confidence']),
  p('i10', 'Tell me about a time you had to deliver bad news.', 'interviews', ['interviews']),

  // ── Presentations ───────────────────────────────────────────────────────────
  p('p01', 'Pitch an idea you believe in to a skeptical audience.', 'presentations', ['presentations']),
  p('p02', 'Explain a complex topic to someone with no background in it — your choice of topic.', 'presentations', ['presentations', 'everyday']),
  p('p03', 'Open a talk with a hook that grabs attention in the first 20 seconds.', 'presentations', ['presentations']),
  p('p04', 'Summarize a book or article you have read recently in 90 seconds.', 'presentations', ['presentations', 'everyday']),
  p('p05', 'Explain what your company or project does to someone at a dinner party.', 'presentations', ['presentations', 'everyday']),
  p('p06', 'Present a problem and three possible solutions. Choose one and defend it.', 'presentations', ['presentations', 'interviews']),
  p('p07', 'Give a 60-second status update on something you are currently working on.', 'presentations', ['presentations', 'everyday']),
  p('p08', 'Explain why something that seems complicated is actually simple.', 'presentations', ['presentations', 'everyday']),
  p('p09', 'Close a presentation with a call to action that feels genuine, not pushy.', 'presentations', ['presentations']),
  p('p10', 'Introduce someone you admire as if they are about to take the stage.', 'presentations', ['presentations', 'confidence']),

  // ── Everyday articulation ───────────────────────────────────────────────────
  p('e01', 'Describe what you did yesterday in clear, structured detail.', 'everyday', ['everyday']),
  p('e02', 'Explain how something works — coffee, the internet, a lock, anything you choose.', 'everyday', ['everyday', 'presentations']),
  p('e03', 'Give directions from your home to a place you love.', 'everyday', ['everyday']),
  p('e04', 'Describe a meal you recently enjoyed as if writing a review.', 'everyday', ['everyday']),
  p('e05', 'Explain the plot of a film or show to someone who has never seen it.', 'everyday', ['everyday']),
  p('e06', 'Describe your neighborhood or town to someone who has never visited.', 'everyday', ['everyday']),
  p('e07', 'Tell someone how to do something you know how to do well — step by step.', 'everyday', ['everyday', 'presentations']),
  p('e08', 'Describe a recent decision you made, big or small, and why you made it.', 'everyday', ['everyday', 'confidence']),
  p('e09', 'Explain what you are working on right now to someone outside your field.', 'everyday', ['everyday', 'presentations']),
  p('e10', 'Describe a typical morning in your life in vivid detail.', 'everyday', ['everyday']),

  // ── Storytelling ────────────────────────────────────────────────────────────
  p('s01', 'Tell a 90-second story about a moment that changed you.', 'storytelling', ['confidence', 'everyday']),
  p('s02', 'Describe a place from your childhood so vividly that someone could picture it.', 'storytelling', ['confidence', 'everyday']),
  p('s03', 'Tell the story of a stranger who left an impression on you.', 'storytelling', ['confidence', 'everyday']),
  p('s04', 'Tell a story about a time you were completely out of your comfort zone.', 'storytelling', ['confidence']),
  p('s05', 'Tell the story of how you got your current job, skill, or hobby.', 'storytelling', ['confidence', 'interviews']),
  p('s06', 'Describe the most interesting conversation you have had in the past month.', 'storytelling', ['everyday', 'confidence']),
  p('s07', 'Tell a story that ends with a lesson you did not expect to learn.', 'storytelling', ['confidence']),
  p('s08', 'Describe a risk you took and what happened.', 'storytelling', ['confidence', 'interviews']),
  p('s09', 'Tell the story of a mentor, teacher, or person who shaped how you think.', 'storytelling', ['confidence']),
  p('s10', 'Tell a story about a time something went completely wrong — and why it was okay.', 'storytelling', ['confidence', 'interviews']),

  // ── Persuasion ──────────────────────────────────────────────────────────────
  p('r01', 'Convince someone to read your favorite book.', 'persuasion', ['presentations', 'confidence']),
  p('r02', 'Argue for a position you actually disagree with. Make it convincing.', 'persuasion', ['presentations', 'confidence']),
  p('r03', 'Sell something ordinary — a paperclip, a rock, a paper bag — in 60 seconds.', 'persuasion', ['presentations']),
  p('r04', 'Make the case that a habit most people consider unproductive is actually valuable.', 'persuasion', ['presentations', 'confidence']),
  p('r05', 'Convince a skeptical friend to try something you love.', 'persuasion', ['presentations', 'everyday']),
  p('r06', 'Argue that a commonly held belief is wrong. Back it up.', 'persuasion', ['presentations', 'confidence']),
  p('r07', 'Pitch yourself for a job you are not qualified for on paper.', 'persuasion', ['interviews', 'confidence']),
  p('r08', 'Make the case for a cause you care about in 90 seconds.', 'persuasion', ['presentations', 'confidence']),
  p('r09', 'Convince someone to change one small thing in their daily routine.', 'persuasion', ['everyday', 'presentations']),
  p('r10', 'Defend an unpopular opinion you genuinely hold.', 'persuasion', ['confidence', 'presentations']),
];

export const FOCUS_TO_CATEGORIES: Record<
  string,
  PromptCategory[]
> = {
  interviews: ['interviews', 'presentations', 'persuasion'],
  presentations: ['presentations', 'storytelling', 'persuasion'],
  everyday: ['everyday', 'storytelling', 'interviews'],
  confidence: ['storytelling', 'persuasion', 'everyday'],
};
