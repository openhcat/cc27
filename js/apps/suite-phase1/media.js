import { area, card, contact, date, guide, number, select, text } from './kit.js';

/** Media: personal libraries, household collections and self-hosted service discovery. */
export const MEDIA_APPS = {
  'cc:personal-media': {
    app: 'cc:personal-media',
    collection: 'titles',
    title: 'Personal media library',
    subtitle: 'Movies, shows, music, games and books you own, want or finished.',
    icon: 'fa-solid fa-clapperboard',
    noun: 'title',
    accent: 'media',
    category: 'Media',
    description: 'Movies, shows, music, games and books you own, want or finished.',
    fields: [
      text('title', 'Title', 'The Bear', true),
      select('type', 'Type', ['Movie', 'Show', 'Music', 'Game', 'Book', 'Other']),
      select('status', 'Status', ['Want', 'Watching', 'Finished', 'Paused', 'Dropped']),
      number('rating', 'Rating (0–10)', 0),
      text('platform', 'Platform or service', 'Jellyfin / shelf / library'),
      text('tags', 'Tags', 'comedy, kitchen, short episodes'),
      contact('owner', 'Who it belongs to'),
      area('note', 'Note', 'Why it is here and whether to continue')
    ],
    starter: { title: 'The Bear', type: 'Show', status: 'Want', platform: 'Jellyfin', tags: 'comedy, kitchen' },
    related: [{ label: 'Open Media', route: 'cc:media' }],
    card: (item) => card(`${item.type || 'Movie'} · ${item.status || 'Want'}`, item.title || 'Untitled title', item.tags || 'No tags', [item.platform, item.rating && `${item.rating}/10`].filter(Boolean).join(' · ') || 'No platform'),
    guide: guide(
      'Keep one personal catalogue for everything you mean to watch, read, play or listen to. The value is not a perfect database; it is a reliable answer to “what do I already have?”',
      ['Decide whether the library holds only owned titles or also streaming availability.', 'Pick a rating scale and stick to it.'],
      [
        ['Add the title once', 'Use a consistent title and platform. If you own multiple editions, note the edition in the tags or platform field.'],
        ['Keep status honest', 'Want is a real intention, not a dumping ground. Move to Paused or Dropped so the list stays useful.'],
        ['Write a short note', 'Record who recommended it or why you stopped. That context is worth more than a star rating later.'],
        ['Use tags for mood and access', 'Tags should help you choose tonight, not recreate a retail catalogue.']
      ],
      [['Status', 'Watching means actively in progress; Paused means you intend to return; Dropped means you do not.'], ['Rating', 'Personal, not objective. Leave it at zero until finished if you prefer.'], ['Platform', 'Where you can actually access it, including a self-hosted service.']],
      'Update after finishing something and review the Want list monthly. Prune titles you no longer intend to start.',
      ['Do not store account passwords here.', 'Keep spoilers out of shared notes.', 'When a service disappears, update the platform rather than deleting the history.']
    )
  },

  'cc:watchlist': {
    app: 'cc:watchlist',
    collection: 'picks',
    title: 'Watchlist picker',
    subtitle: 'Combine mood, runtime and who is watching to choose from your own library.',
    icon: 'fa-solid fa-masks-theater',
    noun: 'watchlist pick',
    accent: 'media',
    category: 'Media',
    description: 'Combine watchlists, mood, runtime and who is watching to suggest something from the user’s own library.',
    fields: [
      text('pick', 'Pick', 'Friday night comedy', true),
      select('mood', 'Mood', ['Light', 'Funny', 'Tense', 'Thoughtful', 'Family', 'Background']),
      select('runtime', 'Runtime', ['Under 30 min', '30–60 min', '1–2 hours', 'Over 2 hours', 'Any']),
      text('audience', 'Who is watching', 'Me / partner / family'),
      text('shortlist', 'Shortlist', 'The Bear; Paddington 2; Taskmaster'),
      number('votes', 'Votes', 0),
      text('chosen', 'Chosen title'),
      select('status', 'Status', ['Shortlist', 'Chosen', 'Watched', 'Skipped']),
      area('note', 'Why this fits tonight', 'Mood, constraints and who suggested it')
    ],
    starter: { pick: 'Friday night comedy', mood: 'Funny', runtime: '30–60 min', audience: 'Me and partner', status: 'Shortlist' },
    related: [{ label: 'Open Personal media', route: 'cc:personal-media' }],
    card: (item) => card(`${item.mood || 'Light'} · ${item.status || 'Shortlist'}`, item.pick || 'Untitled pick', item.shortlist || 'No shortlist yet', [item.runtime, item.chosen && `Chosen: ${item.chosen}`].filter(Boolean).join(' · ') || 'Any runtime'),
    guide: guide(
      'The picker turns a vague “what should we watch?” into a short, constrained decision. It should reduce choice, not create another endless list.',
      ['Start from titles already in your personal library or watchlist.', 'Agree the constraints before suggesting anything: time, mood, audience.'],
      [
        ['Name the occasion', '“Friday night comedy under an hour” is a better card than “movies.” The title is the decision context.'],
        ['Shortlist three, not thirty', 'Use the shortlist field for a small set. If nobody can choose from three, the constraints are wrong.'],
        ['Record the choice', 'Set Chosen when a title wins. This makes the watchlist useful history rather than a guessing game.'],
        ['Clear skipped picks', 'Skipped teaches you something. Review skipped picks monthly to avoid repeating the same suggestion.']
      ],
      [['Mood', 'A human label, not a genre taxonomy. Keep it short.'], ['Votes', 'Optional; useful for households where everyone gets a say.'], ['Status', 'Watched means the pick actually happened, not just that it was chosen.']],
      'Use ad hoc when choosing something. Review skipped and watched picks monthly to improve the shortlist.',
      ['Do not add a title you cannot access tonight without noting the platform.', 'Respect household age limits and content preferences.', 'Keep spoilers out of shared notes.']
    )
  },

  'cc:photos-memories': {
    app: 'cc:photos-memories',
    collection: 'albums',
    title: 'Photos & memories',
    subtitle: 'Albums, event timelines, favourites and shared collections.',
    icon: 'fa-regular fa-images',
    noun: 'album',
    accent: 'media',
    category: 'Media',
    description: 'Albums, event timelines, favorites and shared collections.',
    fields: [
      text('album', 'Album', 'Summer at the lake', true),
      date('when', 'Date or date range'),
      text('people', 'People or groups'),
      text('place', 'Place'),
      text('cover', 'Cover photo link'),
      text('sharedWith', 'Shared with', 'Family / specific people'),
      select('favorite', 'Favourite', ['No', 'Yes']),
      select('status', 'Status', ['Private', 'Shared', 'Archived']),
      area('story', 'The story', 'What happened and what to remember')
    ],
    starter: { album: 'Summer at the lake', when: '2026-07-18', place: 'Lake house', status: 'Private', story: 'Annual family weekend.' },
    related: [{ label: 'Open Media', route: 'cc:media' }],
    card: (item) => card(`${item.when || 'Undated'} · ${item.status || 'Private'}`, item.album || 'Untitled album', item.story || 'No story yet', [item.place, item.people].filter(Boolean).join(' · ') || 'No place recorded'),
    guide: guide(
      'Treat an album as a memory with context, not just a folder of files. A date, a place and a short story make it findable and meaningful years later.',
      ['Choose the canonical home for the original photos before creating the album.', 'Confirm who is comfortable being included and shared.'],
      [
        ['Date and place the memory', 'Approximate dates are fine; a rough month is better than blank. Add place in human language.'],
        ['Write one paragraph of story', 'Record what happened, who was there and why it mattered. Avoid a full diary.'],
        ['Set sharing deliberately', 'Private by default. Shared means specific people or a household space; never assume a public link is safe.'],
        ['Archive, do not erase', 'When an album is no longer active, archive it. Keep the original files and the story together.']
      ],
      [['Favourite', 'A quick filter for the memories you return to, not a quality judgement.'], ['Status', 'Archived hides the album from everyday browsing without deleting it.'], ['Cover photo', 'A stable link to the album’s best entry point.']],
      'Add memories after an event and review favourites at the end of the year. Check sharing when family circumstances change.',
      ['Do not upload images of other people without their comfort.', 'Strip location metadata before public sharing.', 'Keep a backup of originals outside this register.']
    )
  },

  'cc:music-library': {
    app: 'cc:music-library',
    collection: 'music',
    title: 'Music library',
    subtitle: 'Playlists, listening history, ratings and a reliable rediscovery shelf.',
    icon: 'fa-solid fa-music',
    noun: 'album or playlist',
    accent: 'media',
    category: 'Media',
    description: 'Playlists, listening history, ratings and rediscovery.',
    fields: [
      text('title', 'Album or playlist', 'Sunday morning', true),
      text('artist', 'Artist or curator'),
      text('genre', 'Genre or mood'),
      number('rating', 'Rating (0–10)', 0),
      date('lastPlayed', 'Last played'),
      text('platform', 'Platform', 'Navidrome / vinyl / streaming'),
      select('status', 'Status', ['In rotation', 'Rediscover', 'Archived']),
      area('note', 'Note', 'Why it is saved and when to play it')
    ],
    starter: { title: 'Sunday morning', artist: 'Various artists', genre: 'Calm', platform: 'Navidrome', status: 'In rotation' },
    related: [{ label: 'Open Media', route: 'cc:media' }],
    card: (item) => card(`${item.genre || 'Music'} · ${item.status || 'In rotation'}`, item.title || 'Untitled music', item.artist || 'Unknown artist', [item.platform, item.lastPlayed && `Played ${item.lastPlayed}`].filter(Boolean).join(' · ') || 'No platform'),
    guide: guide(
      'A music library should help you choose what to play, not recreate a streaming service. Keep playlists and albums that carry a memory or a use case.',
      ['Decide whether the library tracks albums, playlists or both.', 'Link to the service that actually holds the music.'],
      [
        ['Name the listening moment', '“Sunday morning” is more useful than “mix 4.” Use the title for the occasion and the note for the contents.'],
        ['Record the source', 'Platform tells you where to play it. If a service disappears, the note preserves what the collection was.'],
        ['Use Rediscover', 'Move music you have not played in months to Rediscover. Review that list monthly instead of hoarding everything in rotation.'],
        ['Rate sparingly', 'A rating is for your future self. Leave it blank until you have a strong opinion.']
      ],
      [['Status', 'In rotation means you actively choose it; Rediscover is a gentle reminder; Archived is history.'], ['Last played', 'A date is enough; do not log every listen.'], ['Platform', 'The canonical place to play this collection.']],
      'Curate rotation monthly and revisit Rediscover when you want something familiar. Archive playlists tied to a past season or event.',
      ['Do not store service credentials in notes.', 'Keep explicit content labels out of shared household lists where needed.', 'Back up locally owned music separately from this index.']
    )
  },

  'cc:podcast-shelf': {
    app: 'cc:podcast-shelf',
    collection: 'shows',
    title: 'Podcast & audiobook shelf',
    subtitle: 'Subscriptions, queues, bookmarks, notes and listening progress.',
    icon: 'fa-solid fa-headphones',
    noun: 'show or book',
    accent: 'media',
    category: 'Media',
    description: 'Subscriptions, queues, bookmarks, notes and listening progress.',
    fields: [
      text('title', 'Title', 'The Rest Is History', true),
      text('creator', 'Show or author'),
      select('type', 'Type', ['Podcast', 'Audiobook', 'Lecture', 'Radio']),
      number('progress', 'Progress %', 0),
      number('queue', 'Queue position', 0),
      text('bookmark', 'Bookmark or episode'),
      text('nextUp', 'Next up'),
      select('status', 'Status', ['Queued', 'Listening', 'Finished', 'Paused']),
      area('note', 'Note', 'Why it is queued and what to remember')
    ],
    starter: { title: 'The Rest Is History', creator: 'Goalhanger', type: 'Podcast', status: 'Queued' },
    related: [{ label: 'Open Media', route: 'cc:media' }],
    card: (item) => card(`${item.type || 'Podcast'} · ${item.status || 'Queued'}`, item.title || 'Untitled show', item.nextUp || item.bookmark || 'No next episode', [item.creator, item.progress && `${item.progress}%`].filter(Boolean).join(' · ') || 'No creator'),
    guide: guide(
      'The shelf answers two questions: what am I listening to, and what comes next? Keep progress and bookmarks lightweight so the queue stays trustworthy.',
      ['Choose where listening happens: a podcast app, Audiobookshelf or a local library.', 'Clear old finished items before adding a large backlog.'],
      [
        ['Queue deliberately', 'Queue position is a rough order, not a promise. Move one or two items to Listening rather than marking everything in progress.'],
        ['Use the bookmark for the exact next thing', 'An episode number or chapter is enough. Put the reason in the note.'],
        ['Update progress at pause points', 'Approximate percentage is fine. Paused means you intend to return; Finished clears it from the active queue.'],
        ['Keep notes short', 'One idea worth remembering, a question to follow up, or who recommended it.']
      ],
      [['Status', 'Listening means actively in progress; Queued means you have not started.'], ['Queue position', 'Lower numbers play sooner. Zero means unscheduled.'], ['Next up', 'The exact next episode or chapter, not the series name.']],
      'Review the queue weekly and clear finished items monthly. Update progress when you stop for more than a day.',
      ['Do not store copyrighted downloads here.', 'Respect household profiles and content settings.', 'Keep spoilers out of shared notes.']
    )
  },

  'cc:reading-library': {
    app: 'cc:reading-library',
    collection: 'reading',
    title: 'Reading library',
    subtitle: 'Books, articles, comics, highlights and progress in one shelf.',
    icon: 'fa-solid fa-book-open',
    noun: 'reading item',
    accent: 'media',
    category: 'Media',
    description: 'Ebooks, articles, comics, reading lists, highlights and progress.',
    fields: [
      text('title', 'Title', 'The Design of Everyday Things', true),
      text('author', 'Author'),
      select('format', 'Format', ['Book', 'Article', 'Comic', 'Newsletter', 'Paper']),
      text('list', 'List or shelf', 'Design fundamentals'),
      number('progress', 'Progress %', 0),
      number('rating', 'Rating (0–10)', 0),
      text('highlight', 'Highlight', 'One line worth keeping'),
      date('review', 'Revisit'),
      select('status', 'Status', ['Want', 'Reading', 'Finished', 'Paused']),
      area('note', 'Note', 'Why it is here and what to do with it')
    ],
    starter: { title: 'The Design of Everyday Things', author: 'Don Norman', format: 'Book', list: 'Design fundamentals', status: 'Want' },
    related: [{ label: 'Open Files', route: 'cc:files' }],
    card: (item) => card(`${item.format || 'Book'} · ${item.status || 'Want'}`, item.title || 'Untitled reading', item.author || 'Unknown author', [item.list, item.progress && `${item.progress}%`].filter(Boolean).join(' · ') || 'No list'),
    guide: guide(
      'A reading library is a decision aid and a memory aid. Track what you are actually reading, keep one useful highlight, and let the Want list stay finite.',
      ['Choose a small set of lists or shelves instead of a complex tag system.', 'Decide whether articles and books share one shelf or separate ones.'],
      [
        ['Add the source, not just the title', 'Author and format help you find it again. Put the canonical link in the note when it is an article.'],
        ['Keep one highlight', 'A single line you would quote is more useful than a full clipping dump. Add a note about why it matters.'],
        ['Review the Want list', 'Remove items you no longer intend to read. Reading is not a competition.'],
        ['Revisit with a date', 'Use Revisit for ideas you want to apply later, not for every book.']
      ],
      [['Progress', 'Approximate is fine. Paused means you intend to return.'], ['Highlight', 'One sentence, not the whole book.'], ['Revisit', 'A future date when the idea should resurface.']],
      'Update progress when you stop reading and review the Want list monthly. Revisit highlights quarterly.',
      ['Do not store copyrighted full texts here.', 'Keep citations when the idea may be used publicly.', 'Respect library lending limits andDRM.']
    )
  },

  'cc:game-library': {
    app: 'cc:game-library',
    collection: 'games',
    title: 'Game library',
    subtitle: 'Every platform, backlog and playthrough with the context to choose next.',
    icon: 'fa-solid fa-gamepad',
    noun: 'game',
    accent: 'media',
    category: 'Media',
    description: 'Games across platforms, backlogs, playtime, achievements and ownership.',
    fields: [
      text('game', 'Game', 'Outer Wilds', true),
      text('platform', 'Platform', 'PC / console / handheld'),
      select('ownership', 'Ownership', ['Owned', 'Subscribed', 'Shared', 'Wishlist', 'Sold']),
      number('playtime', 'Playtime (hours)', 0),
      number('achievements', 'Achievements', 0),
      select('backlog', 'Backlog', ['Next', 'Later', 'Someday', 'Not interested']),
      number('rating', 'Rating (0–10)', 0),
      date('lastPlayed', 'Last played'),
      select('status', 'Status', ['Backlog', 'Playing', 'Completed', 'Dropped']),
      area('note', 'Note', 'Why it is queued and where you left off')
    ],
    starter: { game: 'Outer Wilds', platform: 'PC', ownership: 'Owned', backlog: 'Next', status: 'Backlog' },
    related: [{ label: 'Open Media', route: 'cc:media' }],
    card: (item) => card(`${item.platform || 'PC'} · ${item.status || 'Backlog'}`, item.game || 'Untitled game', item.note || 'No note yet', [item.ownership, item.playtime && `${item.playtime}h`].filter(Boolean).join(' · ') || 'No ownership'),
    guide: guide(
      'Use the library to choose the next game, not to catalogue every sale you have ever bought. Backlog should be a shortlist of intent, not a museum of guilt.',
      ['Pick a target number for Next, usually three to five games.', 'Separate owned games from wishlist items so the backlog stays honest.'],
      [
        ['Record where you left off', 'A chapter, zone or quest is more useful than a percentage. This is the note that gets you back in.'],
        ['Keep Next small', 'Move one game to Playing and leave the rest in Later. Someday is for genuine maybes.'],
        ['Log playtime roughly', 'Approximate hours are enough. Achievements are optional context, not a score.'],
        ['Drop with dignity', 'Dropped is a valid state. Record why so you do not reinstall the same game next year.']
      ],
      [['Backlog', 'Next is the active shortlist; Later and Someday keep the pressure low.'], ['Ownership', 'Subscribed games may leave; do not plan around them as owned.'], ['Status', 'Playing means actively in progress; Completed means the main story or goal is done.']],
      'Review Next monthly and update progress after each session. Prune Someday twice a year.',
      ['Do not store account credentials or licence keys here.', 'Respect household profiles and age ratings.', 'Keep spoilers out of shared notes.']
    )
  },

  'cc:media-diary': {
    app: 'cc:media-diary',
    collection: 'entries',
    title: 'Media diary',
    subtitle: 'A short personal journal of what you watched, read, played or listened to.',
    icon: 'fa-regular fa-pen-to-square',
    noun: 'diary entry',
    accent: 'media',
    category: 'Media',
    description: 'A personal journal of what someone watched, read, played or listened to.',
    fields: [
      text('title', 'Title', 'Arrival, second watch', true),
      select('type', 'Type', ['Watched', 'Read', 'Played', 'Listened']),
      date('when', 'Date'),
      number('rating', 'Rating (0–10)', 0),
      text('mood', 'Mood', 'Quiet, hopeful'),
      text('with', 'With', 'Alone / family / friends'),
      text('highlight', 'Moment or line', 'The language scene'),
      select('status', 'Status', ['Logged', 'Favourite', 'Rewatch', 'Skip']),
      area('note', 'Reflection', 'What stayed with you and why')
    ],
    starter: { title: 'Arrival, second watch', type: 'Watched', rating: 9, mood: 'Thoughtful', status: 'Favourite' },
    related: [{ label: 'Open Personal media', route: 'cc:personal-media' }],
    card: (item) => card(`${item.type || 'Watched'} · ${item.status || 'Logged'}`, item.title || 'Untitled entry', item.note || item.highlight || 'No reflection yet', [item.when, item.rating && `${item.rating}/10`].filter(Boolean).join(' · ') || 'No date'),
    guide: guide(
      'The diary is for reflection, not cataloguing. Write what stayed with you; a few honest sentences are more valuable than a completion log.',
      ['Choose whether entries are private by default or shared with a household.', 'Do not force a rating if a number does not capture the experience.'],
      [
        ['Anchor the entry', 'Title, type and date are enough. Add who you were with for context.'],
        ['Write one specific memory', 'A scene, line or mechanic is better than “it was good.” Specific detail makes the entry worth rereading.'],
        ['Use Favourite sparingly', 'A favourite is something you would recommend or return to, not every entry you enjoyed.'],
        ['Let Rewatch mean something', 'Use Rewatch for works you intend to revisit, and note what you noticed on the latest pass.']
      ],
      [['Mood', 'Your mood at the time, not the work’s genre.'], ['Highlight', 'One moment or line, with spoiler caution if shared.'], ['Status', 'Logged is neutral; Skip means you intentionally moved on.']],
      'Write when something ends or lingers. Review favourites at the end of the year.',
      ['Keep spoilers out of shared entries.', 'Do not publish another person’s private story without consent.', 'A diary is not a review queue; skip entries when you have nothing to say.']
    )
  },

  'cc:family-media': {
    app: 'cc:family-media',
    collection: 'profiles',
    title: 'Family media space',
    subtitle: 'Profiles, shared lists, parental controls and household recommendations.',
    icon: 'fa-solid fa-people-roof',
    noun: 'household profile',
    accent: 'media',
    category: 'Media',
    description: 'Profiles, shared lists, parental controls and household recommendations.',
    fields: [
      text('profile', 'Profile', 'Family living room', true),
      text('ageBand', 'Age band', 'All ages / 8+ / teen / adult'),
      text('allowed', 'Allowed ratings', 'U, PG, 12'),
      text('sharedList', 'Shared list', 'Friday family films'),
      select('controls', 'Parental controls', ['Off', 'Profile PIN', 'Rating limit', 'Approval required']),
      text('favourites', 'Household favourites'),
      text('recommend', 'Recommended next'),
      select('status', 'Status', ['Active', 'Restricted', 'Paused']),
      area('note', 'Household note', 'Preferences, accessibility needs and what to avoid')
    ],
    starter: { profile: 'Family living room', ageBand: 'All ages', allowed: 'U, PG', controls: 'Rating limit', status: 'Active' },
    related: [{ label: 'Open Media', route: 'cc:media' }],
    card: (item) => card(`${item.ageBand || 'All ages'} · ${item.status || 'Active'}`, item.profile || 'Untitled profile', item.recommend || item.favourites || 'No recommendation yet', [item.controls, item.allowed].filter(Boolean).join(' · ') || 'No controls set'),
    guide: guide(
      'A household media space is about trust and shared taste. Keep profile rules visible, recommendations inclusive, and never put sensitive PINs or passwords in this register.',
      ['Agree the household rating limits and who can change them.', 'Ask each person what they actually enjoy, including accessibility needs.'],
      [
        ['Define the profile', 'A profile is a viewing context, not a person’s private account. Record the age band and allowed ratings.'],
        ['Set controls explicitly', 'Rating limit and approval required are different protections. Record which is in force and who holds the PIN outside CoolCloud.'],
        ['Curate recommendations together', 'Use household favourites and one shared list. Rotate who chooses so the same taste does not dominate.'],
        ['Review as children grow', 'Age bands and limits should change deliberately. Restricted means the profile is paused for review, not secretly edited.']
      ],
      [['Allowed ratings', 'A short, visible list is easier to enforce than a complex policy.'], ['Controls', 'Never record the actual PIN or password here.'], ['Status', 'Paused hides the profile from everyday use without deleting its history.']],
      'Review limits twice a year and whenever a household member’s needs change. Refresh the shared list monthly.',
      ['Never store parental-control PINs or streaming passwords.', 'Respect each person’s privacy and viewing history.', 'Check accessibility options before recommending a title.']
    )
  },

  'cc:media-inbox': {
    app: 'cc:media-inbox',
    collection: 'saved',
    title: 'Media inbox',
    subtitle: 'Save links, trailers, songs, books and videos now; sort them later.',
    icon: 'fa-solid fa-inbox',
    noun: 'saved item',
    accent: 'media',
    category: 'Media',
    description: 'Save links, trailers, songs, books and videos from anywhere to sort later.',
    fields: [
      text('title', 'Saved item', 'Trailer: new sci-fi film', true),
      select('type', 'Type', ['Trailer', 'Film', 'Show', 'Song', 'Book', 'Video', 'Article']),
      text('link', 'Link'),
      text('source', 'Saved from', 'Message / recommendation / feed'),
      contact('savedBy', 'Saved by'),
      text('tags', 'Tags', 'sci-fi, maybe'),
      select('priority', 'Priority', ['Low', 'Normal', 'High']),
      date('remind', 'Review on'),
      select('status', 'Status', ['Unsorted', 'Shortlisted', 'Filed', 'Done']),
      area('note', 'Why it was saved', 'Who recommended it and what to do next')
    ],
    starter: { title: 'Trailer: new sci-fi film', type: 'Trailer', source: 'Recommendation', status: 'Unsorted' },
    related: [{ label: 'Open Personal media', route: 'cc:personal-media' }],
    card: (item) => card(`${item.type || 'Link'} · ${item.status || 'Unsorted'}`, item.title || 'Untitled save', item.note || item.link || 'No link recorded', [item.source, item.savedBy].filter(Boolean).join(' · ') || 'No source'),
    guide: guide(
      'The inbox is a temporary landing pad. Save quickly, then sort weekly into a library, wishlist or discard. An inbox that never empties is just another backlog.',
      ['Choose where sorted items go: personal library, watchlist, reading shelf or trash.', 'Set a weekly sorting appointment.'],
      [
        ['Capture the link and why', 'One line about who recommended it or what caught your attention. Without that, the link is meaningless later.'],
        ['Sort weekly', 'Move to Shortlisted if you intend to act, Filed if it belongs in a library, Done if you consumed it.'],
        ['Use Review on for maybes', 'A future date lets an item resurface without cluttering the active list.'],
        ['Delete without guilt', 'Unsorted items older than a month can be archived. Saving is not a commitment.']
      ],
      [['Source', 'Where it came from, so you can judge trust and context later.'], ['Status', 'Unsorted is temporary; Filed means it has a home.'], ['Priority', 'High is for something you intend to act on this week.']],
      'Empty the inbox weekly. Review maybes monthly and archive anything that no longer interests you.',
      ['Do not save pirated or unsafe links into a shared space.', 'Strip tracking parameters before sharing a link onward.', 'Respect paywalls and copyright when saving content.']
    )
  },

  'cc:service-directory': {
    app: 'cc:service-directory',
    collection: 'services',
    title: 'Service directory',
    subtitle: 'Browse self-hosted integrations by purpose, owner and connection health.',
    icon: 'fa-solid fa-server',
    noun: 'service',
    accent: 'infra',
    category: 'Media',
    description: 'Browse self-hosted integrations by purpose, media, photos, reading, home or files.',
    fields: [
      text('service', 'Service', 'Jellyfin', true),
      select('purpose', 'Purpose', ['Movies and shows', 'Photos', 'Music', 'Audiobooks and podcasts', 'Reading', 'Smart home', 'Personal files', 'Other']),
      text('url', 'Service URL', 'http://localhost:8096'),
      contact('owner', 'Owner'),
      text('version', 'Version'),
      select('auth', 'Authentication', ['Local account', 'Single sign-on', 'API key in vault', 'Shared household']),
      date('checked', 'Last checked'),
      select('health', 'Health', ['Reachable', 'Slow', 'Auth expired', 'Unreachable', 'Unknown']),
      area('notes', 'Connection notes', 'What the service holds, access rules and where credentials live')
    ],
    starter: { service: 'Jellyfin', purpose: 'Movies and shows', url: 'http://localhost:8096', auth: 'Local account', health: 'Unknown' },
    related: [{ label: 'Open App Store', route: 'store' }, { label: 'Open Connect', route: 'cc:connect' }],
    card: (item) => card(`${item.purpose || 'Service'} · ${item.health || 'Unknown'}`, item.service || 'Untitled service', item.url || 'No URL recorded', [item.owner, item.checked && `Checked ${item.checked}`].filter(Boolean).join(' · ') || 'No owner'),
    guide: guide(
      'The directory is the household map of self-hosted tools. Record where each service lives, what it holds and who owns it; keep credentials in a vault, never in this register.',
      ['Install the service first through the App Store or your own host.', 'Decide which household members should have access.'],
      [
        ['Register the service and purpose', 'Use the URL people actually open. Group by purpose so a newcomer can find photos or music without knowing product names.'],
        ['Record ownership and auth', 'A service without an owner becomes orphaned. State whether access is local, SSO or vault-backed.'],
        ['Check health honestly', 'Reachable means you loaded it today. Auth expired is actionable; Unknown is not a substitute for testing.'],
        ['Document the connection', 'Note what data it holds and any limitations. Link to install notes rather than copying secrets.']
      ],
      [['Health', 'Slow is a real state; record it before it becomes unreachable.'], ['Authentication', 'API key in vault means the key is stored elsewhere, not in this record.'], ['Last checked', 'The date of the last real request to the service.']],
      'Check critical services weekly and the full directory monthly. Update health immediately after a host or certificate change.',
      ['Never paste API keys, passwords or tokens into a note.', 'Do not expose a self-hosted URL publicly just to test it.', 'Remove a service from the directory when it is decommissioned.']
    )
  }
};
