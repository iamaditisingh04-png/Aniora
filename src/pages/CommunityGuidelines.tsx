import { motion, useReducedMotion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { usePageTitle } from '../lib/usePageTitle'
import { ArrowLeft, ArrowRight, Check, Sparkle } from '../components/ui/Icons'

const RULES = [
  {
    title: 'Argue the story, not the person',
    body: 'Disagree with a take as hard as you like. Harassment, slurs, dogpiling and threats have no home here — they are removed and can cost the account.',
  },
  {
    title: 'Spoilers stay behind the warning',
    body: 'Mark the box when a comment reveals a twist, a death, an ending or a character turn. Readers choose when to open it. Do not describe the spoiler in the warning itself.',
  },
  {
    title: 'Debates are opinions, not verdicts',
    body: 'The arena records what the community thinks. It does not declare canonical facts about power levels, quality or taste. Vote, argue, and let the count be a count.',
  },
  {
    title: 'No spam, raids or manufactured activity',
    body: 'Duplicate comments, copy-pasted arguments, vote brigading and automated posting are rate-limited and removed. ANIORA never seeds fake comments to look populated.',
  },
  {
    title: 'Requests need enough to act on',
    body: 'Name the title, season, episode, language or correction. Duplicate requests are merged into the original so votes collect in one place.',
  },
  {
    title: 'Watch rooms are private by default',
    body: 'Share the code only with people you trust. The host controls playback and can close the room. Content is synchronised only where ANIORA holds the rights or is running a clearly labelled demo.',
  },
  {
    title: 'Report, block, move on',
    body: 'Every comment can be reported and every member blocked. Blocked members disappear from your discussions and rooms. Moderators see the report queue and can hide or delete content.',
  },
  {
    title: 'Your profile, your visibility',
    body: 'You decide whether your community profile is public and whether your library and activity are shown. Nothing in this section overrides those switches.',
  },
]

export default function CommunityGuidelines() {
  usePageTitle('Community guidelines')
  const reduce = useReducedMotion()
  return (
    <div className="pb-24 pt-[112px]">
      <div className="shell max-w-4xl">
        <Link
          to="/community"
          className="inline-flex items-center gap-2 text-[9px] uppercase tracking-[0.2em] text-bone/35 transition hover:text-bone"
        >
          <ArrowLeft size={12} /> Community
        </Link>
        <motion.div
          initial={reduce ? false : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
        >
          <p className="eyebrow mt-8">House rules</p>
          <h1 className="mt-3 font-display text-[clamp(2rem,5vw,3.6rem)] font-extrabold uppercase leading-[0.95] tracking-[-0.04em] text-bone">
            Keep the room
            <br />
            <span className="font-serif font-normal normal-case italic text-lav">worth entering.</span>
          </h1>
          <p className="mt-5 max-w-2xl text-[13px] leading-[1.85] text-bone/45">
            ANIORA's community is for people who want to talk about anime with care and wit. These
            rules apply to comments, replies, debates, arguments, requests, feedback and watch-room
            chat. Moderators can hide or delete content, and repeated abuse can close an account's
            access to community features.
          </p>
        </motion.div>

        <div className="mt-10 space-y-3">
          {RULES.map((rule, index) => (
            <motion.section
              key={rule.title}
              initial={reduce ? false : { opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.5, delay: index * 0.03 }}
              className="rounded-[5px] border border-white/[0.08] bg-white/[0.018] p-5 sm:p-6"
            >
              <div className="flex items-start gap-4">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-lav/25 bg-lav/[0.05] text-lav/70">
                  <Check size={12} />
                </span>
                <div>
                  <h2 className="font-display text-base font-semibold text-bone/85">{rule.title}</h2>
                  <p className="mt-1.5 text-[11.5px] leading-relaxed text-bone/40">{rule.body}</p>
                </div>
              </div>
            </motion.section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/[0.08] pt-6">
          <p className="flex items-center gap-2 text-[9px] uppercase tracking-[0.16em] text-bone/25">
            <Sparkle size={11} className="text-lav/40" /> Report from the comment itself — every report
            is queued for a moderator
          </p>
          <Link
            to="/community"
            className="inline-flex items-center gap-2 rounded-full border border-white/15 px-5 py-2 text-[9px] uppercase tracking-[0.18em] text-bone/65 transition hover:border-lav/45 hover:text-bone"
          >
            Back to community <ArrowRight size={11} />
          </Link>
        </div>
      </div>
    </div>
  )
}
