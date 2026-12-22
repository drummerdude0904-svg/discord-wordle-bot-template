import { Client, Events, GatewayIntentBits } from 'discord.js';

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const isSummaryMessage = (content: string) =>
  /Your group is on (?:a|an)\s+\d+\s+day streak!/i.test(content);

const USER_ID_MAP: Record<string, string> = {
  '680996816040624298': 'jorgie',
  '504120265106653187': 'zack',
  '498352098996649994': 'tony',
  '943654394463940638': 'andre',
  '943687568531279874': 'noah',
  '707737563187773500': 'brendan',
  '751196491158126613': 'harry',
  '562409441631272983': 'connor',
  '671555906864939008': 'blum',
};

const normalizeUserName = (raw: string): string => {
  const value = raw.trim().toLowerCase();

  if (value === '@zack' || value === 'zack') return 'zack';
  if (
    value === '@oh he’s so good' ||
    value === 'oh he’s so good' ||
    value === 'oh he' ||
    value === 'oh' ||
    value === 's so good' ||
    value === '@s so good'
  ) {
    return 'harry';
  }
  if (
    value === '@the rock' ||
    value === 'the rock' ||
    value === '@rock' ||
    value === 'rock'
  ) {
    return 'brendan';
  }
  if (value === '@ricky rubio' || value === 'ricky rubio' || value === 'ricky') return 'harry';
  if (value === '@harrison' || value === 'harrison') return 'harry';
  if (value === '@connor hsu' || value === 'connor hsu' || value === 'connor') return 'connor';
  if (value === '@noah\\.besner' || value === 'noah\\.besner' || value === 'noah.besner' || value === 'noah') return 'noah';
  if (value === '@brenduch' || value === 'brenduch' || value === 'brendan') return 'brendan';
  if (value === '@andre123' || value === 'andre123') return 'andre';
  if (value === '@jorgie' || value === 'jorgie') return 'jorgie';
  if (value === '@tony' || value === 'tony') return 'tony';
  if (value === '@blum' || value === 'blum') return 'blum';

  return value
    .replace(/^@/, '')
    .replace(/\\\./g, '.')
    .replace(/[^\w\s'.-]/g, '')
    .trim();
};

const extractUsersFromRow = (rowUsersText: string): string[] => {
  const users: string[] = [];

  const mentionIds = [...rowUsersText.matchAll(/<@(\d+)>/g)];
  for (const match of mentionIds) {
    const id = match[1];
    users.push(USER_ID_MAP[id] ?? id);
  }

  let working = rowUsersText
    .replace(/<@(\d+)>/g, ' ')
    .replace(/@/g, ' ')
    .replace(/\\\./g, '.')
    .replace(/the rock/gi, ' brendan ')
    .replace(/oh he’s so good/gi, ' harry ')
    .replace(/oh he/gi, ' harry ')
    .replace(/s so good/gi, ' harry ')
    .replace(/ricky rubio/gi, ' harry ')
    .replace(/harrison/gi, ' harry ')
    .replace(/zack/gi, ' zack ')
    .replace(/connor hsu/gi, ' connor ')
    .replace(/connor/gi, ' connor ')
    .replace(/rock/gi, ' brendan ')
    .replace(/blum/gi, ' blum ')
    .replace(/noah\.besner/gi, ' noah ')
    .replace(/brenduch/gi, ' brendan ')
    .replace(/andre123/gi, ' andre ')
    .replace(/jorgie/gi, ' jorgie ')
    .replace(/tony/gi, ' tony ');

  const tokens = working
    .split(/\s+/)
    .map((token) => token.trim())
    .filter(Boolean);

  for (const token of tokens) {
    const normalized = normalizeUserName(token);

    if (
      !normalized ||
      normalized === 'the' ||
      normalized === 'rock'
    ) {
      continue;
    }

    if (!users.includes(normalized)) {
      users.push(normalized);
    }
  }

  return [...new Set(users)];
};

const getUserStatsFromSummaryMessages = (messages: string[]) => {
  const stats = new Map<
    string,
    {
      totalGuessCount: number;
      appearances: number;
      crowns: number;
    }
  >();

  for (const message of messages) {
    const lines = message
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    for (const line of lines) {
      const rowMatch = line.match(
        /^(?:👑\s*)?(X|[1-6])\/6:\s*(.+)$/i
      );

      if (!rowMatch) continue;

      const crown = line.trimStart().startsWith('👑');
      const guessText = rowMatch[1];
      const rowUsersText = rowMatch[2];
      const users = extractUsersFromRow(rowUsersText);

      if (users.length === 0) continue;

      const guessValue =
        guessText.toLowerCase() === 'x'
          ? 7
          : Number(guessText);

      for (const user of users) {
        if (user === 'noah' && guessValue === 1) {
          continue;
        }

        const current = stats.get(user) ?? {
          totalGuessCount: 0,
          appearances: 0,
          crowns: 0,
        };

        current.totalGuessCount += guessValue;
        current.appearances += 1;

        if (crown) {
          current.crowns += 1;
        }

        stats.set(user, current);
      }
    }
  }

  const sorted = Array.from(stats.entries())
    .map(([name, value]) => {
      const average = value.appearances
        ? value.totalGuessCount / value.appearances
        : 0;

      return {
        name,
        averageGuessCount: Number(average.toFixed(3)),
        crowns: value.crowns,
        games: value.appearances,
      };
    })
    .sort((a, b) => {
      if (a.averageGuessCount !== b.averageGuessCount) {
        return a.averageGuessCount - b.averageGuessCount;
      }

      if (a.crowns !== b.crowns) {
        return b.crowns - a.crowns;
      }

      return a.name.localeCompare(b.name);
    });

  let previousAverage: number | undefined;
  let previousCrowns: number | undefined;
  let currentRank = 0;
  let numberOfPreviousPlayers = 0;

  return sorted.map((entry) => {
    numberOfPreviousPlayers += 1;

    const tied =
      previousAverage !== undefined &&
      previousCrowns !== undefined &&
      entry.averageGuessCount === previousAverage &&
      entry.crowns === previousCrowns;

    if (!tied) {
      currentRank = numberOfPreviousPlayers;
    }

    previousAverage = entry.averageGuessCount;
    previousCrowns = entry.crowns;

    return {
      ...entry,
      rank: currentRank,
    };
  });
};

const getRankedWordleSummary = (messages: string[]) => {
  const userStats = getUserStatsFromSummaryMessages(messages);

  const sections = [
    {
      title: 'King of the Club',
      entries: userStats.filter((entry) => entry.rank === 1),
    },
    {
      title: 'In the Club',
      entries: userStats.filter(
        (entry) => entry.rank >= 2 && entry.rank <= 4
      ),
    },
    {
      title: 'screaming outside the club',
      entries: userStats.filter((entry) => entry.rank >= 5),
    },
  ];

  const lines: string[] = ['Wordle club rankings:'];

  for (const section of sections) {
    if (section.entries.length === 0) continue;

    lines.push(`\n${section.title}`);

    section.entries.forEach(
      ({ name, rank, averageGuessCount, crowns, games }) => {
        lines.push(
          `${rank}. ${name}: avg ${averageGuessCount.toFixed(3)}, games ${games}, crowns ${crowns}`
        );
      }
    );
  }

  return lines.join('\n');
};

client.once(Events.ClientReady, async () => {
  console.log(`Logged in as ${client.user?.tag}`);

  const wordleChannel = client.channels.cache.find(
    (channel) =>
      channel &&
      'isTextBased' in channel &&
      typeof (channel as any).isTextBased === 'function' &&
      (channel as any).isTextBased() &&
      'name' in channel &&
      (channel as any).name === 'wordle'
  );

  if (!wordleChannel || !('messages' in wordleChannel)) {
    console.log('No #wordle channel found.');
    return;
  }

  const matches: string[] = [];
  let before: string | undefined;

  while (true) {
    const batch = await wordleChannel.messages.fetch({
      limit: 100,
      before,
    });

    if (batch.size === 0) break;

    for (const message of batch.values()) {
      if (isSummaryMessage(message.content || '')) {
        matches.push(message.content);
      }
    }

    const last = batch.last();
    if (!last) break;

    before = last.id;
  }

  console.log(`Picked up ${matches.length} summary messages.`);
  console.log('--- PICKED-UP SUMMARY MESSAGES ---');

  for (let index = 0; index < matches.length; index++) {
    console.log(`\n[Message ${index + 1}/${matches.length}]`);
    console.log(matches[index]);
  }

  console.log('--- END SUMMARY MESSAGES ---');
  console.log(getRankedWordleSummary(matches));
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot) return;
  if (!message.content.toLowerCase().startsWith('!wordle')) return;

  const channel = message.channel;
  if (!channel.isTextBased()) return;

  const authorNames = [
    message.author.username,
    message.author.globalName,
    message.member?.displayName,
  ];
  if (
    USER_ID_MAP[message.author.id] === 'harry' ||
    authorNames.some((name) => name && normalizeUserName(name) === 'harry')
  ) {
    await channel.send('bro thinks he can summon');
    return;
  }

  const matches: string[] = [];
  let before: string | undefined;

  while (true) {
    const batch = await channel.messages.fetch({
      limit: 100,
      before,
    });

    if (batch.size === 0) break;

    for (const msg of batch.values()) {
      if (isSummaryMessage(msg.content || '')) {
        matches.push(msg.content);
      }
    }

    const last = batch.last();
    if (!last) break;

    before = last.id;
  }

    // await channel.send("brendans gay, harrys chopped, andres busted");

  await channel.send(getRankedWordleSummary(matches));
});

await client.login(process.env.DISCORD_BOT_TOKEN);