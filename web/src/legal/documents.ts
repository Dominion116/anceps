import type { Article } from '../content/blocks'

/** Change this when either page changes, and say what changed in the repository history. */
export const LEGAL_UPDATED = '18 December 2026'

export const PRIVACY: Article = {
  slug: 'privacy',
  title: 'Privacy',
  summary: 'What Anceps collects, where it goes, how long it stays, and what you can do about it. Written in plain words.',
  meta: `Last updated ${LEGAL_UPDATED}`,
  blocks: [
    { type: 'h2', id: 'short-version', text: 'The short version' },
    {
      type: 'ul',
      items: [
        'Anceps has **no accounts, no ads, no analytics and no tracking scripts**. It sets **no cookies**.',
        'Today the website only shows a hand-written sample. **Nothing you type on it is sent anywhere.**',
        'When live runs open, the spec you test is sent to Anthropic’s Claude models and kept on our server for 30 days.',
        'Please do not put anything confidential, or anyone’s personal details, in a spec.',
      ],
    },

    { type: 'h2', id: 'who-we-are', text: 'Who we are' },
    {
      type: 'p',
      text: 'Anceps is an open-source project made for Cortensor Hackathon #5 by Dominion116 on GitHub. It is not a company. The code is at [github.com/Dominion116/anceps](https://github.com/Dominion116/anceps). To ask about anything on this page, open an issue there. Please do not put personal details in a public issue.',
    },

    { type: 'h2', id: 'on-the-website-today', text: 'On the website today' },
    {
      type: 'p',
      text: 'The site runs a sample run from data written by hand. The spec, the fields, your choices and any words you type stay in your browser. They are not sent to us or to anyone else.',
    },

    { type: 'h3', id: 'browser-storage', text: 'What is kept in your browser' },
    {
      type: 'table',
      caption: 'What the site keeps in your browser',
      head: ['What', 'Where', 'Why', 'How long'],
      rows: [
        [
          'The state of your sample run: your choices, approvals and fields',
          '`sessionStorage`, as `anceps-sample-run`',
          'So the run is still there if you reload the page.',
          'Until you close the tab.',
        ],
        [
          'That you have seen the notice about storage',
          '`localStorage`, as `anceps-notice`',
          'So the notice is not shown on every visit.',
          'Until you clear this site’s data.',
        ],
      ],
    },
    {
      type: 'p',
      text: 'These are not cookies, and they are never sent to a server. Both are needed for the site to work the way you expect, so there is nothing to opt in to. To remove them, clear this site’s data in your browser settings. The notice will then show again.',
    },

    { type: 'h3', id: 'hosting-logs', text: 'Hosting logs' },
    {
      type: 'p',
      text: 'The site is served by Vercel. Like any web host, it receives standard details of each request, such as your IP address, your browser and the page asked for, in order to deliver the page and keep the service secure. We do not use these details ourselves, and Vercel handles them under [its own privacy policy](https://vercel.com/legal/privacy-policy). The fonts are served from our own address, so no font service sees your visit.',
    },

    { type: 'h2', id: 'when-live-runs-open', text: 'When live runs open' },
    {
      type: 'p',
      text: 'Live runs are not open yet. This section describes how they will work, and we will not open them until it is true.',
    },
    {
      type: 'h3',
      id: 'what-a-live-run-collects',
      text: 'What a live run collects',
    },
    {
      type: 'ul',
      items: [
        'The spec and worked example you submit.',
        'What the agents produce from them: the fields, the programs and their assumptions, the test inputs, the answers, the splits and the new wording.',
        'Your choices and approvals.',
        'Counts of requests and tokens, and the time each step took.',
        'A random run address and a secret that goes with it. The secret is the part of the link after the `#`, which your browser never sends to our hosting logs. We store only a scrambled form of it. Anyone with the full link can open the run, so treat the link as private.',
      ],
    },
    {
      type: 'p',
      text: 'We do not ask for your name, email or any account details. We do not use your spec to train anything.',
    },
    { type: 'h3', id: 'where-it-goes', text: 'Where it goes' },
    {
      type: 'table',
      caption: 'Who receives data in a live run',
      head: ['Who', 'What they get', 'Why'],
      rows: [
        [
          'Anthropic',
          'Your spec and example, and what the agents have produced so far, in each request to its Claude models.',
          'To do the work. Anthropic handles it under [its own terms and privacy policy](https://www.anthropic.com/legal/privacy).',
        ],
        [
          'Render',
          'The whole run, stored in our database on its servers.',
          'To host the server and keep your run while you work.',
        ],
        ['Vercel', 'Standard request details for the website.', 'To serve the website.'],
      ],
    },
    {
      type: 'p',
      text: 'Programs written by the agents never run on our server or send anything out. They run in a sandbox with no network access. See [Safety and the sandbox](/docs/safety).',
    },
    { type: 'h3', id: 'how-long', text: 'How long it is kept' },
    {
      type: 'p',
      text: 'A live run is deleted 30 days after it was created, with everything stored for it. The run page will have a button to delete it sooner, and deleting it removes it for good. Anthropic and Render keep what they keep under their own policies.',
    },
    {
      type: 'h3',
      id: 'keys',
      text: 'API keys',
    },
    {
      type: 'p',
      text: 'The terminal tool and, if it opens, the option to use your own key on the site, use your Anthropic key only to make your requests. A key is read from the environment by name and is removed from anything that is stored, logged, shown or exported. We never ask you to send a key in a message or an issue.',
    },

    { type: 'h2', id: 'the-terminal-tool', text: 'The terminal tool' },
    {
      type: 'p',
      text: 'If you run Anceps yourself from the terminal, it runs on your machine. Your spec goes to Anthropic with your own key, and the run is stored in the database file you choose. We receive nothing.',
    },

    { type: 'h2', id: 'your-choices', text: 'Your choices' },
    {
      type: 'ul',
      items: [
        'Keep confidential and personal information out of specs. Test a cleaned-up version.',
        'Use the terminal tool if you do not want a spec to reach our server.',
        'Clear this site’s data in your browser to remove what the site keeps there.',
        'Ask us, through an issue on the repository, to look into or delete anything you believe we hold. If you are in a place whose law gives you rights over your data, such as the right to see, correct or delete it, you may use them in the same way.',
      ],
    },

    { type: 'h2', id: 'children', text: 'Children' },
    {
      type: 'p',
      text: 'Anceps is for people who write and review specs for work. It is not meant for children, and we do not knowingly collect anything from them.',
    },

    { type: 'h2', id: 'security', text: 'Security' },
    {
      type: 'p',
      text: 'The site and the server use HTTPS. Runs can be opened only with their secret link. Keys and provider organisation IDs are removed from stored text. Model-written programs run only in a sandbox. No system is perfectly secure, so please keep secrets out of specs.',
    },

    { type: 'h2', id: 'changes', text: 'Changes' },
    {
      type: 'p',
      text: 'If we change this page, we change the date at the top, and the history of the page is in the repository. If we make a material change to what a live run collects, we will say so on the site before it starts to apply.',
    },
  ],
}

export const TERMS: Article = {
  slug: 'terms',
  title: 'Terms of service',
  summary: 'The rules for using the Anceps website and the tools around it, in plain words.',
  meta: `Last updated ${LEGAL_UPDATED}`,
  blocks: [
    { type: 'h2', id: 'agreeing', text: 'Using Anceps means agreeing to this' },
    {
      type: 'p',
      text: 'These terms cover the Anceps website and the live runs it will offer. They do not change the licence of the code, which is the MIT licence. If you do not agree with them, please do not use the site.',
    },
    {
      type: 'p',
      text: 'Anceps is a hackathon project made by Dominion116 on GitHub. It is offered as it is, by one person, for free.',
    },

    { type: 'h2', id: 'what-it-is', text: 'What Anceps is' },
    {
      type: 'p',
      text: 'Anceps has AI agents build programs from a spec and shows you where they disagree. Today the website shows a sample run written by hand. Live runs, and the option to use your own key on the site, are not open yet. When they open, these terms apply to them too.',
    },

    { type: 'h2', id: 'your-content', text: 'Your content' },
    {
      type: 'ul',
      items: [
        'You keep all rights in the specs and examples you submit.',
        'You give us permission to process them in order to run your test: to store them, to send them to Anthropic’s models, and to show you the result. That is all we use them for.',
        'Only submit what you have the right to submit.',
        'Do not submit confidential information, trade secrets, anyone’s personal details, credentials, or anything illegal. Live runs send your spec to a third party. See [Privacy](/privacy).',
      ],
    },

    { type: 'h2', id: 'acceptable-use', text: 'Acceptable use' },
    { type: 'p', text: 'Please do not:' },
    {
      type: 'ul',
      items: [
        'use Anceps to break the law or the rights of others;',
        'try to get past a limit, such as the number of live runs, or use the site in an automated way that puts a load on it;',
        'try to break out of the sandbox, reach another person’s run, or get at keys or data that are not yours. If you find a weakness, please tell us by opening an issue on the repository, without including anything private;',
        'use the site to produce material that is harmful or misleading about real people.',
      ],
    },
    {
      type: 'p',
      text: 'We may stop a run, or refuse one, if it breaks these terms or puts the service at risk.',
    },

    { type: 'h2', id: 'limits-on-the-service', text: 'Limits on the service' },
    {
      type: 'p',
      text: 'Live runs cost real money, so they are limited. The limits are shown on the site and can change. They include a cap on the length of a spec, a small number of live runs a day for everyone, and a time after which a run is deleted. A run can be refused or stopped when a limit is reached. Everything done until then is kept for you while the run lasts.',
    },

    { type: 'h2', id: 'results', text: 'Results come from AI models' },
    {
      type: 'p',
      text: 'The programs, the explanations and the new wording are written by AI models, and models make mistakes. A result shows where AI builders disagreed. It is not a statement that your spec is correct or complete, and it is not legal, financial, medical or other professional advice. A run that finds nothing does not mean your spec is clear. You decide what your spec should say, and you are responsible for it. See [Limits and honesty](/docs/limits).',
    },

    { type: 'h2', id: 'no-warranty', text: 'No warranty' },
    {
      type: 'p',
      text: 'Anceps is provided “as is” and “as available”, with no promise that it will be accurate, always working, free of errors, or fit for any purpose. It may be slow, change, or stop at any time, especially while it is a hackathon project.',
    },

    { type: 'h2', id: 'liability', text: 'Our responsibility' },
    {
      type: 'p',
      text: 'To the fullest extent the law allows, Dominion116 and anyone who has contributed to Anceps are not liable for any loss or damage that comes from using it or from relying on its results, including lost profit, lost data or decisions made from a result. Nothing in these terms limits a responsibility that the law does not allow to be limited.',
    },

    { type: 'h2', id: 'open-source', text: 'Open source' },
    {
      type: 'p',
      text: 'The code is under the [MIT licence](https://github.com/Dominion116/anceps/blob/main/LICENSE). You may use, copy and change it under that licence, and run it yourself. Anceps uses [OpenMinion](https://github.com/openminion/openminion) and other open-source software, each under its own licence. The names Anceps, Claude, Anthropic, Vercel and Render belong to their owners.',
    },

    { type: 'h2', id: 'third-parties', text: 'Other services' },
    {
      type: 'p',
      text: 'Live runs depend on Anthropic, Render and Vercel. Their terms and policies apply to what they do. We are not responsible for them.',
    },

    { type: 'h2', id: 'changes-and-ending', text: 'Changes and ending' },
    {
      type: 'p',
      text: 'We may change these terms. We will change the date at the top, and the history of the page is in the repository. If you keep using the site after a change, you accept the new terms. You can stop using Anceps at any time. We can stop offering it, or end your access, at any time too.',
    },

    { type: 'h2', id: 'contact', text: 'Contact' },
    {
      type: 'p',
      text: 'Open an issue on [the repository](https://github.com/Dominion116/anceps/issues). Please do not put anything private in it.',
    },
  ],
}
