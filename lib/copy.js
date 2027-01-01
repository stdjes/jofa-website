// Every heading, line and button on the public site, with its original wording. Owners and admins can change any of them in
// Website info; only what they change is stored. Page: [name, where it is, sections]. Section: [name, where to look, texts].
// Text: key: [label, original words, 1 for a longer box]. Words in curly brackets, like {team}, are filled in by the site.
const g = (tab, about) => ['On Google and in the browser tab', '.ph1,.hero', { tab: ['Page name', tab], google: ['Description', about, 1] }];
const top = (title, text, more = {}) => ['Top of the page', '.ph1', { title: ['Heading', title], text: ['Line under the heading', text, 1], ...more }];
export const COPY = {
  head: ['Header and menu', 'On every page', [
    ['Main menu', 'header', { teams: ['Teams', 'Teams'], fixtures: ['Fixtures', 'Fixtures'], people: ['Coaches & staff', 'Coaches & staff'], news: ['News', 'News'], partners: ['Partners', 'Partners'], about: ['About', 'About'], join: ['Yellow button', 'Join JOFA'] }],
    ['Under "Fixtures"', 'header', { fix1: ['First link', 'Fixtures'], fix1s: ['Its small line', 'Who we play next'], fix2: ['Second link', 'Results'], fix2s: ['Its small line', 'Scores and reports'], fix3: ['Third link', 'Training days'], fix3s: ['Its small line', 'The weekly timetable'], fix4: ['Fourth link', 'Events'], fix4s: ['Its small line', 'Trials, JOFA Day and more'] }],
    ['Under "About"', 'header', { ab1: ['Our story', 'Our story'], ab1s: ['Its small line', 'How it began and what is next'], ab2: ['Player profiles', 'Player profiles'], ab2s: ['Its small line', 'Meet some of our players'], ab3: ['Photos', 'Photos'], ab3s: ['Its small line', 'Matches, training and events'], ab4: ['Videos', 'Videos'], ab4s: ['Its small line', 'Clips you can swipe through'], ab5: ['Volunteer', 'Volunteer'], ab5s: ['Its small line', 'Coach, scout or medical help'], ab6: ['Keeping players safe', 'Keeping players safe'], ab6s: ['Its small line', 'How we look after children'], ab7: ['Contact', 'Contact'], ab7s: ['Its small line', 'Call, email or visit'] }],
    ['Bar at the bottom of phones', '.tb', { tab1: ['First', 'Home'], tab2: ['Second', 'Fixtures'], tab3: ['Yellow button', 'Join'], tab4: ['Fourth', 'Training'], tab5: ['Fifth', 'News'] }],
  ]],
  foot: ['Footer', 'On every page', [
    ['Links, first column', 'footer', { one: ['Name of the column', 'Academy'], list1: ['Links', [['Fixtures', '/fixtures'], ['Results', '/results'], ['Training days', '/training'], ['Events', '/events'], ['Coaches & staff', '/meet-the-team'], ['News', '/news'], ['Photos', '/photos'], ['Videos', '/videos'], ['Our story', '/about'], ['Keeping players safe', '/safety']]] }],
    ['Links, second column', 'footer', { two: ['Name of the column', 'Get involved'], list2: ['Links', [['Join JOFA', '/join'], ['Volunteer', '/volunteer'], ['Partner with us', '/partners'], ['Contact us', '/contact']]] }],
    ['Partner logos', '.pfl', { par: ['Heading', 'Our partners'] }],
    ['Other words', 'footer', { teams: ['Name of the teams column', 'Teams'], contact: ['Name of the contact column', 'Contact'], own: ['Name after the ©', 'Johnny Football Academy'], privacy: ['Privacy link', 'Privacy policy'] }],
    ['"Join a team" card above the footer', '.jc', { join: ['Heading', 'Want to join a team?'], jtext: ['Line under it', "Fill in the team's form and a coach calls you.", 1], jbtn: ['Button', 'Join JOFA'] }],
  ]],
  home: ['Home', '/', [
    ['Top of the page', '.hero', { title: ['Heading', 'We color football'], text: ['Line under the heading', 'Training and matches for boys and girls from age five, in Asaba and Okpanam, Delta State.', 1], join: ['First button', 'Join JOFA'], see: ['Second button', 'See fixtures'], next: ['Heading when no match is planned', 'Next match'], nonext: ['Line when no match is planned', 'New fixtures are on the way.', 1], recent: ['Results card', 'Recent results'] }],
    ['Partners', '.pst', { par: ['Heading', 'Our partners'] }],
    ['Fixtures', '#fixtures', { fix: ['Heading', 'Fixtures'], fixall: ['Button', 'See all fixtures'], nofix: ['When there are none', 'No fixtures yet. New ones show here first.', 1] }],
    ['Training days', '#training', { tr: ['Heading', 'Training days'], trall: ['Button', 'See the whole week'], rest: ['On a day without training', 'Rest day'], restl: ['Line under it', 'No training on {day}'] }],
    ['Upcoming events', '#events', { ev: ['Heading', 'Upcoming events'], evall: ['Button', 'See all'] }],
    ['Find your team', '#teams', { teams: ['Heading', 'Find your team'], teamst: ['Line under it', 'Open a team to see its coach, fixtures and form to join.', 1], teamsb: ['Button', 'Help me choose'] }],
    ['Sempres', '#sempres', { sem: ['Heading', 'JOFA Sempres'], semt: ['Text', "Our girls' team, with its own squad, training days and fixtures. New players are welcome.", 1], semb: ['Button', 'See the Sempres page'], semn: ['Match card', 'Next match'] }],
    ['News', '#news', { news: ['Heading', 'News and updates'], newsall: ['Button', 'All news'], report: ['Button on a match report', 'Read the report'], story: ['Button on other stories', 'Read the story'] }],
    ['Videos', '#watch', { watch: ['Heading', 'Watch'], watchall: ['Button', 'All videos'], yt: ['YouTube button', 'JOFA on YouTube'] }],
    ['Photos', '#photos', { photos: ['Heading', 'Photos'], photosall: ['Button', 'Open the gallery'] }],
    ['Join, at the bottom', '#join', { jn: ['Heading', 'Your first session starts here'], jnt: ['Text', "Pick a team. You'll see its coach, training days and its own form to join.", 1], jnb: ['Button', 'Help me choose'], jnc: ['Card heading', 'Choose a team'] }],
    g('Football Academy in Asaba, Delta State, Nigeria | JOFA', 'Johnny Football Academy (JOFA) trains boys and girls from age five in Asaba and Okpanam, Delta State, Nigeria. See fixtures and training days, and join.'),
  ]],
  fixtures: ['Fixtures', '/fixtures', [
    top('Fixtures', 'Every JOFA match coming up. Pick a team to see only its games.', { cal: ['First button', 'Add matches to my calendar'], res: ['Second button', 'See results'] }),
    ['Rest of the page', '#fixtures', { next: ['Big match', 'Next match'], soon: ['List heading', 'Coming up'], none: ['When there are none', 'No matches are planned yet. New ones show here first.', 1], see: ['When the line-up is ready', 'See line-up'], wait: ['While the line-up is awaited', 'Line-up loading'] }],
    g('Football Fixtures in Asaba', 'Upcoming JOFA football matches in Asaba and Okpanam, Delta State: dates, kick-off times, places and line-ups for all five teams.'),
  ]],
  results: ['Results', '/results', [
    top('Results', 'Every score, with who scored and how the match went.', { fix: ['Button', 'See fixtures'] }),
    ['Rest of the page', '#results', { last: ['Big match', 'Latest result'], all: ['List heading', 'All results'], none: ['When there are none', 'No results yet.'], older: ['Button', 'Show older results'] }],
    g('Football Results in Asaba', 'JOFA football results in Asaba and Okpanam, Delta State: scores, scorers and match summaries for all five teams.'),
  ]],
  match: ['Match pages', 'Every match', [
    ['Match facts', '.facts', { when: ['Date', 'Date'], ko: ['Kick-off', 'Kick-off'], where: ['Where', 'Where'], team: ['Team', 'Team'], goals: ['Goals', 'JOFA goals'], best: ['Player of the match', 'Player of the match'] }],
    ['After the match', '.sum', { sum: ['Heading', 'Match summary'], nosum: ['Before the summary is written', 'The match summary shows here once the coach adds it.', 1], more: ['Second heading', 'More from the match'] }],
    ['More matches', '.fx', { others: ['Heading', 'More {team} matches'], all: ['Button', 'See all'], none: ['When there are none', 'No other {team} matches are planned yet.', 1] }],
  ]],
  training: ['Training days', '/training', [
    top('Training days', 'The same timetable every week. Changes show here first.', { cal: ['Button', 'Add training to my calendar'] }),
    ['This week', '#week', { week: ['Heading', 'This week'], next: ['Above the countdown', 'Next training day'], now: ['While training is on', 'Training now'], none: ['When there is no timetable', "The timetable is being updated. Call us for this week's times.", 1] }],
    ['What to bring', '.br', { bring: ['Heading', 'What to bring'], b1: ['First card', 'Boots and socks'], b1t: ['Its text', 'Studs for grass, long socks'], b2: ['Second card', 'Shin pads'], b2t: ['Its text', 'Every session, no exceptions'], b3: ['Third card', 'Water'], b3t: ['Its text', 'A full bottle with your name on it'], b4: ['Fourth card', 'JOFA kit'], b4t: ['Its text', 'Or a plain black top'] }],
    g('Football Training in Asaba', 'Football training for children and young people in Asaba and Okpanam, Delta State. See the days, times and places for every JOFA team, and what to bring.'),
  ]],
  events: ['Events', '/events', [
    top('Upcoming events', 'Trials, JOFA Day, camps, tournaments and days for the community. New ones show here first.', { cal: ['Button', 'Add them to my calendar'] }),
    ['When nothing is planned', '.none', { none: ['Text', 'Nothing is planned right now. You can still join a team at any time.', 1] }],
    g('Football Trials and Events in Asaba', 'Football trials, camps, tournaments and community days with JOFA in Asaba and Okpanam, Delta State, with dates, times and places.'),
  ]],
  team: ['Team pages', 'All five teams', [
    ['Buttons at the top', '.ph1', { join: ['First button', 'Join the {team}'], fix: ['Second button', 'See fixtures'] }],
    ['Facts, match and result', '.facts', { who: ['Who it is for', "Who it's for"], train: ['Training', 'Training'], ground: ['Home ground', 'Home ground'], next: ['Next match', 'Next match'], nonext: ['When none is planned', 'No match is planned yet. It shows here first.', 1], last: ['Last result', 'Last result'], nolast: ['Before the first match', 'The journey starts here'], nolastt: ['Its text', 'The {team} are preparing for their first match. Every score will be kept here from that day on.', 1], record: ['Record', 'The record so far'] }],
    ['The squad', '#squad', { squad: ['Heading', 'The squad'], nosquad: ['While it is empty', 'The squad is being picked'], nosquadt: ['Its text', 'Players appear here once the coach adds them. There is room for you.', 1] }],
    ['The form', '#form', { form: ['Heading', 'Join the {team}'], formt: ['Text', 'This form is only for the {team}. A coach calls back to arrange a first session.', 1], send: ['Button', 'Send to the {team} coach'], thanks: ['Thank-you message', 'The {team} coach will call you to arrange a first session.', 1] }],
  ]],
  join: ['Join JOFA', '/join', [
    top('Join JOFA', "Each team has its own page and its own form. Start with the player's age."),
    ['How old is the player?', '.best', { age: ['Heading', 'How old is the player?'], pick: ['Before an age is chosen', 'Choose an age, or open any team below.', 1], a1: ['First age', '5 to 8'], a1t: ['Its text', 'Starters is the place to begin: small groups and lots of touches.', 1], a2: ['Second age', '9 to 12'], a2t: ['Its text', 'Promise is our under-13 team. Players new to football can also begin with the Starters.', 1], a3: ['Third age', '13 to 15'], a3t: ['Its text', 'Talents is our under-16 team, and it plays competitive matches.', 1], a4: ['Fourth age', '16 and over'], a4t: ['Its text', 'Elites are the senior boys.', 1], a5: ['Fifth choice', 'A girl of any age'], a5t: ['Its text', "Sempres is our girls' team. New players are welcome.", 1], go: ['Button', 'Go to the {team} form'] }],
    ['What happens next', '.stp', { next: ['Heading', 'What happens next'], s1: ['First step', "Fill in the team's form"], s1t: ['Its text', 'It takes about three minutes. A parent or guardian fills it in for under-18s.', 1], s2: ['Second step', 'A coach calls you'], s2t: ['Its text', 'They answer your questions and agree a day for the first session.', 1], s3: ['Third step', 'Come and play'], s3t: ['Its text', 'Bring boots, shin pads and water. The coach meets you at the field.', 1] }],
    ['Common questions', '#questions', { faq: ['Heading', 'Common questions'] }],
    g('Join a Football Academy in Asaba', 'Join a football academy in Asaba and Okpanam, Delta State. Boys and girls from age five are welcome. Pick a team by age, fill in its form and a coach calls you.'),
  ]],
  people: ['Coaches & staff', '/meet-the-team', [
    top('The people behind JOFA', 'The coaches who train our players, and the people who run the academy.'),
    ['Section headings', '#coaches', { coaches: ['Coaches', 'Coaches'], care: ['Management', 'Management and care'] }],
    ['Want to help out?', '.helpr', { help: ['Heading', 'Want to help out?'], helpt: ['Text', 'We need assistant coaches, fitness coaches, medics, scouts and interns.', 1], helpb: ['Button', 'Volunteer with us'] }],
    g('Football Coaches in Asaba', 'Meet the football coaches who train JOFA players in Asaba and Okpanam, Delta State, and the people who run the academy.'),
  ]],
  news: ['News', '/news', [
    top('News and updates', 'Match reports, player of the month, events and club news from the academy.'),
    ['Rest of the page', '.newt', { none: ['When there are no stories', 'No stories yet. The first one shows here.', 1], soon: ['Events heading', 'Coming up at JOFA'], soonb: ['Events button', 'All events'], more: ['Older stories', 'More stories'], next: ['Under a story', 'Read next'], nextb: ['Button under a story', 'All news'], share: ['Share box', 'Share this story'] }],
    g('Football Academy News from Asaba', 'Match reports, player of the month, events and videos from Johnny Football Academy in Asaba and Okpanam, Delta State, Nigeria.'),
  ]],
  partners: ['Partners', '/partners', [
    top('Our partners', 'Businesses that help young players in Asaba and Okpanam train, travel and play.', { btn: ['Button', 'Become a partner'] }),
    ['Ways to help', '.br', { ways: ['Heading', 'Ways to help'], w1: ['First card', 'Kits'], w1t: ['Its text', "Put your name on a team's shirt"], w2: ['Second card', 'Equipment'], w2t: ['Its text', 'Balls, cones, bibs and goals'], w3: ['Third card', 'Travel'], w3t: ['Its text', 'Help a team get to away matches'], w4: ['Fourth card', 'Player fund'], w4t: ['Its text', 'Cover fees for a player in need'], w5: ['Fifth card', 'Media'], w5t: ['Its text', 'Photos, videos and match coverage'], w6: ['Sixth card', 'Medical support'], w6t: ['Its text', 'First aid, check-ups and physiotherapy'], w7: ['Seventh card', 'Food and water'], w7t: ['Its text', 'Keep players fed on training and match days'], w8: ['Eighth card', 'School support'], w8t: ['Its text', 'Books, fees and learning for young players'] }],
    ['The form', '#form', { form: ['Heading', 'Partner with us'], formt: ['Text', 'Tell us about your business. Someone from our team will reach out to you.', 1], send: ['Button', 'Send to JOFA'], thanks: ['Thank-you message', 'Someone from our team will reach out to you. We look forward to having you on board.', 1] }],
    g('Support Youth Football in Asaba', 'Partner with a football academy in Asaba and Okpanam, Delta State, Nigeria, and help young players train, travel and play.'),
  ]],
  about: ['Our story', '/about', [
    top('A stage for local talent', 'JOFA gives footballers in Asaba and Okpanam a place to train hard and be seen.'),
    ['Our story', '.lite', { story: ['Heading', 'Our story'], c1: ['First card', 'How it began'], c1t: ['Its text', 'Coach Johnny started the academy on Saturday 15 June 2024. Fans call us the BlackYhellos.', 1], c2: ['Second card', 'Our mission'], c2t: ['Its text', 'To create a platform for footballers to be seen. We promise real development, and never empty travel offers.', 1], c3: ['Third card', 'Our vision'], c3t: ['Its text', 'To be a respected grassroots academy whose players are skilled, strong-minded and ready for the game.', 1] }],
    ['Where we are now', '.now', { now: ['Heading', 'Where we are now'], n1: ['Count of teams', 'teams'], n2: ['Count of players', 'registered players'], n3: ['Count of sessions', 'training sessions a week'], n4: ['Count of matches', 'matches played'], nowt: ['Text', "JOFA now runs {teams} teams, from the Starters at age five to the Elites, with Sempres for girls. Every team has its own training days and its own coach's form to join.", 1] }],
    ['Where we are headed', '.nxt-h', { next: ['Heading', 'Where we are headed'], d1: ['First card', 'More matches'], d1t: ['Its text', 'Regular fixtures for every team, so each player gets the chance to be seen.', 1], d2: ['Second card', 'Room for more players'], d2t: ['Its text', 'A clear path from the Starters to the Elites, and a growing Sempres squad.', 1], d3: ['Third card', 'Stronger support'], d3t: ['Its text', 'Partners and volunteers who help with kits, travel and medical care.', 1] }],
    ['Photos, volunteer and partners', '.duo', { photos: ['Photos heading', 'Photos'], photosb: ['Photos button', 'See all photos'], vol: ['Volunteer heading', 'Volunteer'], volt: ['Volunteer text', 'Give a few hours as an assistant coach, fitness coach, medic, scout or intern.', 1], volb: ['Volunteer button', 'Offer to help'], par: ['Partners heading', 'Partners'], part: ['Partners text', 'See who supports JOFA, and how your business can help.', 1], parb: ['Partners button', 'Meet our partners'] }],
    ['Have a question?', '.helpr', { ask: ['Heading', 'Have a question?'], askt: ['Text', 'Call, email or send us a message.', 1], askb: ['Button', 'Contact us'] }],
    g('Our Story: Youth Football in Asaba', 'The story of Johnny Football Academy in Asaba and Okpanam, Delta State, Nigeria: how it began, what it stands for and where it is going.'),
  ]],
  photos: ['Photos', '/photos', [
    top('Gallery', 'Matches, training and days out with the academy. The newest photos show first.', { t1: ['Photos tab', 'Photos'], t2: ['Videos tab', 'Videos'], none: ['When there are none', 'Photos are on the way.'] }),
    g('Football Photos from Asaba', 'Photos of JOFA football matches, training and events in Asaba and Okpanam, Delta State, Nigeria.'),
  ]],
  videos: ['Videos', '/videos', [
    top('Gallery', 'Clips from matches, training and days out. Tap one, then swipe up for the next.', { none: ['When there are none', 'Videos are on the way.'] }),
    g('Football Videos from Asaba', 'Clips of JOFA football matches, training and events in Asaba and Okpanam, Delta State, Nigeria.'),
  ]],
  players: ['Player profiles', '/players', [
    top('Player profiles', 'Meet the players of every JOFA team. Choose a player to see their card.', { none: ['When there are none', 'Profiles are on the way. Until then, see each squad on its team page.', 1] }),
    g('Football Players in Asaba', 'Meet some of the players of Johnny Football Academy, a football academy in Asaba and Okpanam, Delta State, Nigeria.'),
  ]],
  volunteer: ['Volunteer', '/volunteer', [
    top('Volunteer', 'Give a few hours and help a young player get better.', { btn: ['Button', 'Offer to help'] }),
    ['Where you can help', '.br', { where: ['Heading', 'Where you can help'], c1: ['First card', 'Coaching'], c1t: ['Its text', 'Assistant and fitness coaches'], c2: ['Second card', 'Medical'], c2t: ['Its text', 'First aid and physiotherapy'], c3: ['Third card', 'Scouting'], c3t: ['Its text', 'Help us find local talent'], c4: ['Fourth card', 'Internships'], c4t: ['Its text', 'Media, admin and events'] }],
    ['The form', '#form', { form: ['Heading', 'Offer to help'], formt: ['Text', 'Tell us what you can do and when you are free.', 1], send: ['Button', 'Send my offer'], thanks: ['Thank-you message', 'Someone from the academy will get in touch.', 1] }],
    g('Volunteer in Youth Football, Asaba', 'Help a football academy in Asaba and Okpanam, Delta State, as a coach, medic, scout or intern.'),
  ]],
  contact: ['Contact', '/contact', [
    top('Contact us', "Call, email or send a message. We're in Okpanam, near Asaba, Delta State."),
    ['Ways to reach us', '.cts', { call: ['Main phone', 'Call us'], call2: ['Second phone', 'Second line'], wa: ['WhatsApp', 'WhatsApp'], mail: ['Email', 'Email'], find: ['Address', 'Find us'] }],
    ['The form', '#form', { form: ['Heading', 'Send a message'], formt: ['Text', 'Want to join a team? Its own form is quicker.', 1], join: ['Yellow button', 'Join JOFA'], send: ['Button', 'Send message'], thanks: ['Thank-you message', 'Someone from our team will reply as soon as they can.', 1] }],
    g('Contact Our Football Academy in Asaba', 'Call, email or send a message to Johnny Football Academy, a football academy in Asaba and Okpanam, Delta State, Nigeria.'),
  ]],
  safety: ['Keeping players safe', '/safety', [
    top('Keeping players safe', 'Many of our players are children. This is how we look after them.', { btn: ['Button', 'Call us about a worry'] }),
    ['What we do', '.br', { what: ['Heading', 'What we do'], c1: ['First card', 'A parent signs up'], c1t: ['Its text', 'A parent or guardian fills in the form for anyone under 18', 1], c2: ['Second card', 'You choose who collects'], c2t: ['Its text', 'The Starters form asks who may collect your child', 1], c3: ['Third card', 'First names only'], c3t: ['Its text', 'Young players never show with a surname on this website', 1], c4: ['Fourth card', 'Medical needs'], c4t: ['Its text', 'Allergies and medical notes are kept private, for the staff who need them', 1] }],
    ['The rest of the page', '.art', { body: ['Text', "## Photos of children\n\nWe ask for permission first, and saying no does not affect a player's place. If you want a photo or a name taken off the website, tell us and we will remove it.\n\n## If something worries you\n\nSpeak to any coach, or call {phone}. You can also {message}. If a child is in danger now, call the emergency number 112 first.\n\nSee also {privacy}.", 2] }],
    g('Keeping Young Players Safe', 'How JOFA looks after the children who train with us in Asaba and Okpanam, Delta State, and how to raise a worry.'),
  ]],
  privacy: ['Privacy policy', '/privacy', [
    top('Privacy policy', 'What we store, why we store it, and how to have it changed or deleted.'),
    ['The policy', '.art', { body: ['Text', `## What we collect

When you fill in a form, we store the answers you give: for a player, that means their name, date of birth, football details and the contact details of a parent or guardian. The Starters form also asks about allergies or medical needs, so a coach can keep your child safe.

## Why we collect it

We use these details to contact you by phone or email, arrange training and look after players. Our emails never include a child's name or medical notes. We do not sell them, and we do not use them for advertising.

## How we protect it

Form answers are encrypted before they are stored. Only JOFA staff who need them may see them.

## Notifications

If you turn on notifications, we store the address your browser gives us for sending them, encrypted, and what you chose to hear about. We do not store your name or phone number with it. Stop them at any time from Notifications at the bottom of every page, and we delete both.

## Attendance

When someone arrives at training or leaves, JOFA staff may scan their JOFA card. We store their name, team and the times for one year, and sometimes the name of the person who collected them. Owners and admins can see these records. With the card and its PIN, a player, a parent or a coach can see that one person's own record.

## Children

A parent or guardian must fill in the form for a player under 18. We show young players by first name only. Permission to use photos is a separate choice, and saying no does not affect a player's place.

## How long we keep it

We keep a player's details while they train with us. You can ask us to delete them at any time.

## Cookies

The site follows your device's light or dark setting. If you switch to the other one, it stores that one small choice. If you open an attendance page with a PIN, your phone is remembered for 30 days, or until you lock the page. We do not use tracking or advertising cookies.

## Counting visits

We count visits to our pages with Cloudflare Web Analytics, to see which pages people use. It does not use cookies.

## Your rights

Under the Nigeria Data Protection Act you can ask to see, correct or delete your details. Call {phone} or email {email}. If you are not happy with our answer, you can complain to the Nigeria Data Protection Commission.`, 2] }],
    g('Privacy policy', 'What JOFA stores, why, and how to have it changed or deleted.'),
  ]],
  forms: ['Forms', 'Under every form', [
    ['Every form', '.fc', { note: ['Line under the button', 'We only use these details to answer you.', 1], how: ['Link after it', 'How we look after them'], ty: ['Thank-you heading', "Thank you, we've got your form"], back: ['Thank-you button', 'Back to the site'] }],
  ]],
  missing: ['Page not found', 'Wrong addresses', [
    ['The page', '.soon', { title: ['Heading', 'Page not found'], text: ['Text', 'That page is not here. It may have moved, or the address has a typing mistake.', 1], btn: ['Button', 'Back to the homepage'] }],
  ]],
};
export const PAGE_KEYS = Object.keys(COPY);
export const WORDS = {}, LABELS = {};
for (const [p, [, , parts]] of Object.entries(COPY)) parts.forEach(([part, find, texts], i) => { for (const [k, [label, words, size = 0]] of Object.entries(texts)) { WORDS[`${p}.${k}`] = words; LABELS[`${p}.${k}`] = { page: p, part, i, find, label, size, max: Array.isArray(words) ? 0 : size === 2 ? 12000 : size ? 400 : 70 }; } });
// Places inside the site that a link can lead to.
export const INSIDE = [['/', 'Home'], ['/fixtures', 'Fixtures'], ['/results', 'Results'], ['/training', 'Training days'], ['/events', 'Events'], ['/join', 'Join JOFA'], ['/teams/starters', 'Starters'], ['/teams/promise', 'Promise'], ['/teams/talents', 'Talents'], ['/teams/elites', 'Elites'], ['/teams/sempres', 'Sempres'], ['/meet-the-team', 'Coaches & staff'], ['/players', 'Player profiles'], ['/news', 'News'], ['/photos', 'Photos'], ['/videos', 'Videos'], ['/partners', 'Partners'], ['/about', 'Our story'], ['/volunteer', 'Volunteer'], ['/contact', 'Contact'], ['/safety', 'Keeping players safe'], ['/privacy', 'Privacy policy']];
// The names the original words were written with. A team that has a new name is called by it in them too.
export const FIRST_NAMES = { starters: 'Starters', promise: 'Promise', talents: 'Talents', elites: 'Elites', sempres: 'Sempres' };
// Changes a name where it stands as a whole word. The academy's own name is never touched.
export const swap = (s, from, to) => from === to || !s.includes(from) ? s : s.replace(new RegExp(`Johnny Football Academy|(?<![\\p{L}\\p{N}])${from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu'), m => m === from ? to : m);
// The original words that read differently now, because a team in them has been renamed.
export function renamed(teams) {
  const l = teams.map(t => [FIRST_NAMES[t.slug], t.name]).filter(([a, b]) => a && a !== b), out = {}; if (!l.length) return out;
  const one = s => { l.forEach(([a], i) => { s = swap(s, a, `\u0001${i}\u0001`); }); return s.replace(/\u0001(\d)\u0001/g, (m, i) => l[i][1]); };
  for (const [k, w] of Object.entries(WORDS)) { const x = Array.isArray(w) ? w.map(([a, h]) => [one(a), h]) : one(w); if (JSON.stringify(x) !== JSON.stringify(w)) out[k] = x; }
  return out;
}
export const fill = (s, v) => v ? s.replace(/\{(\w+)\}/g, (m, k) => Object.hasOwn(v, k) ? v[k] : m) : s;
