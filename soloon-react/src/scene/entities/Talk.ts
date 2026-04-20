export class Talk {
  private silenceChance: number;

  private static readonly shootSuccessPhrases: string[] = [
    "Boom! Your bags just got smoked, fool.",
    "Taste the dust and regret, punk.",
    "No more runnin', partner.",
    "Gotcha clean!",
    "Finally! Eat that FTX dump.",
  ];

  private static readonly shootFailPhrases: string[] = [
    "Slippin' like Solana in 2021 outage, punk!",
    "Stand your ground, coward!",
    "Slippery fucker!",
    "Stop hidin', bitch!",
    "You lucky snake today.",
    "Next shot gon' hurt more.",
    "Just wait I'm reloadin' for you.",
    "Yeah i fucked up that one",
    "My bad",
    "No need to rush death",
  ];

  private static readonly hideSuccessPhrases: string[] = [
    "That all you got?",
    "My grandma shoots straighter than that.",
    "Try again when you're sober.",
    "Damn, close! You trash-ass shooter.",
    "Holy hell!",
    "You shoot like a bot!",
    "Whew, close one!",
    "Try aimin' next time, punk.",
    "You ain't ready for this.",
    "That was weak!",
    "You slow as hell.",
    "Reload clown.",
    "Congratulation on your first shot!",
  ];

  private static readonly hideFailPhrases: string[] = [
    "Stop hiding, come now coward!",
    "Haha, Scared already ?",
    "Come out and fight like a man!",
    "Stop wasting time",
    "I'm waiting...",
    "Hey, my eyes, up here",
  ];

  private static readonly killPhrases: string[] = [
    "Time to join Toly in the graveyard, partner.",
    "Say howdy to the zero-balance gang for me.",
    "Dead! Dust to dust, partner.",
    "Rekt for good! No respawn here.",
    "You're history now.",
    "Salute my friend!",
    "Killed clean! Saloon just got quieter.",
    "Game over, punk. Boots mine now.",
  ];

  private static readonly hurtPhrases: string[] = [
    "Damn, you clipped me!",
    "I have to wash the blood on the hat now...",
    "That one hurt, opp.",
    "Still breathin' though.",
    "You got lucky this time",
    "Can't believe his shot connected",
    "Damn you!",
  ];

  private static readonly diePhrases: string[] = [
    "Fuck… I'm down.",
    "Lights out cowboy.",
    "Dead in the dirt… damn.",
    "See ya in hell.",
    "I have no fear of death.",
  ];

  private static readonly reloadPhrases: string[] = [
    "One bullet down, more to go.",
    "Gotta reload… can't die yet.",
    "Click-clack… ready for more.",
    "One more shot… then I'm done.",
  ];

  constructor(silenceChance: number = 0.5) {
    this.silenceChance = silenceChance;
  }

  private getRandomPhrase(phrases: string[]): string | null {
    if (phrases.length === 0) return null;
    if (Math.random() < this.silenceChance) return null;
    const index = Math.floor(Math.random() * phrases.length);
    return phrases[index];
  }

  // Called when character shoots and hit someone
  shootSuccess(): string | null {
    return this.getRandomPhrase(Talk.shootSuccessPhrases);
  }

  // Called when character shoots and miss his target
  shootFail(): string | null {
    return this.getRandomPhrase(Talk.shootFailPhrases);
  }

  // Called when character hides and successfully avoid being shot
  hideSuccess(): string | null {
    return this.getRandomPhrase(Talk.hideSuccessPhrases);
  }

  // Called when character waste his turn by hiding when no one targetted him
  hideFail(): string | null {
    return this.getRandomPhrase(Talk.hideFailPhrases);
  }

  // Called when character shot and killed his target
  kill(): string | null {
    return this.getRandomPhrase(Talk.killPhrases);
  }

  // Called when character get hurt and still have hp left
  hurt(): string | null {
    return this.getRandomPhrase(Talk.hurtPhrases);
  }

  // Called when character dies
  die(): string | null {
    return this.getRandomPhrase(Talk.diePhrases);
  }

  // Called when character reloads
  reload(): string | null {
    return this.getRandomPhrase(Talk.reloadPhrases);
  }
}
