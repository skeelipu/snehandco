import { getStore } from '@netlify/blobs';
import { POLLS, MIN_VISIBLE } from './_shared/polls.mjs';
import { json, listKeys } from './_shared/util.mjs';

// GET -> live, honest numbers. Poll breakdowns are withheld until MIN_VISIBLE votes.
export default async (req) => {
  if (req.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
  const votes = getStore({ name: 'votes', consistency: 'strong' });
  const surveys = getStore({ name: 'surveys', consistency: 'strong' });

  const [voteKeys, voterKeys, surveyKeys] = await Promise.all([
    listKeys(votes, 'v/'),
    listKeys(votes, 'c/'),
    listKeys(surveys, 's/'),
  ]);

  const tally = {};
  let totalVotes = 0;
  for (const k of voteKeys) {
    const [, poll, option] = k.split('/');
    if (!POLLS[poll] || !POLLS[poll].options.includes(option)) continue;
    tally[poll] = tally[poll] || {};
    tally[poll][option] = (tally[poll][option] || 0) + 1;
    totalVotes++;
  }

  let surveyAnswers = 0;
  for (const k of surveyKeys) {
    const n = parseInt(k.split('-').pop(), 10); // key ends with answered-count
    if (Number.isFinite(n)) surveyAnswers += n;
  }

  const polls = {};
  for (const id of Object.keys(POLLS)) {
    const counts = tally[id] || {};
    const total = Object.values(counts).reduce((a, b) => a + b, 0);
    const visible = total >= MIN_VISIBLE;
    polls[id] = visible ? { total, visible, counts } : { total, visible, needed: MIN_VISIBLE };
  }

  return json({
    success: true,
    parentsVoted: voterKeys.length,
    questionsAnswered: totalVotes + surveyAnswers,
    surveysCompleted: surveyKeys.length,
    polls,
  });
};
