# Fresh-eyes review

The route check counts words and buttons, but it cannot say whether a screen
makes sense to someone who has never seen the app. For that, a reviewer with
no project history looks only at the first screen of each page.

1. Take the pictures: `ONLY=ta,gt SHOTS=/tmp/shots node scripts/routes.mjs`.
   Each picture is the first screen of a page, as it opens, before scrolling.
2. Copy one route's pictures (phone first, then laptop) to a new folder and
   rename them `01.png`, `02.png`, ... so their names do not say what the
   screens are for.
3. Give the folder to a reviewer (a person, or a new agent) who knows nothing
   about the project, with only this brief:

   > You are a master's student (or a part-time research assistant) who has
   > never seen this app. You have free-text answers to analyse for your
   > thesis. Look at each picture in order, judging only from what it shows.
   > For each: what is this screen for (one sentence; say if you cannot
   > tell)? What would you press first? Which words or labels are unclear,
   > or would you guess at (quote them)? What makes you stop or feel lost?
   > How sure are you: high, medium or low? Then: the 5 hardest words, the 3
   > screens where you felt most lost, and where you would have given up.
   > Do not suggest redesigns.

4. Read the answers against what each screen is meant to do. A screen the
   reviewer cannot explain in one sentence, or a word they have to guess,
   is a finding.
