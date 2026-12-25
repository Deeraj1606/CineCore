export interface StoryOptionGroup {
  group: string;
  items: string[];
}

export interface ConflictBlueprint {
  id: string;
  label: string;
  suggestedSideQuests: string[];
  suggestedFights: string[];
  suggestedResults: string[];
  suggestedConclusions: string[];
}

export const SETTING_OPTION_GROUPS: StoryOptionGroup[] = [
  {
    group: 'Everyday Worlds',
    items: [
      'College Campus',
      'High School',
      'Corporate Office',
      'Hospital / ER',
      'Police Station',
      'Small Town',
      'Suburban Home',
      'Startup / Tech Hub',
      'Night Train / Highway',
      'Cafe / Diner',
    ],
  },
  {
    group: 'Underworld & Grit',
    items: [
      'Drug Society / Cartel',
      'Mafia / Gangland',
      'Prison / Correctional',
      'Street Alley / Slum',
      'Smuggling Port',
      'Black Market',
      'Underground Fight Club',
      'Illegal Casino',
    ],
  },
  {
    group: 'Institutions & Drama',
    items: [
      'Rural Village',
      'Courtroom',
      'Journalism Newsroom',
      'Film Industry',
      'Sports Academy',
      'Military Base',
      'Political Corridor',
      'Luxury Mansion',
      'Boarding School',
    ],
  },
  {
    group: 'Genre & Atmospheric',
    items: [
      'Coastal Harbor Town',
      'Isolated Haunted House',
      'Dystopian City',
      'Space Station',
      'Sci-Fi Colony',
      'Historical Kingdom',
      'War Zone',
      'Post-Apocalyptic Road',
    ],
  },
];

export const WORLD_RULES_OPTIONS: string[] = [
  'Strict Hierarchy',
  'Hidden Corruption',
  'Peer Pressure',
  'Constant Surveillance',
  'Money Rules All',
  'Unspoken Silence',
  'Survival First',
  'Reputation Economy',
  'Loyalty Over Law',
  'Zero Trust',
  'Double Standards',
  'Secrets Everywhere',
];

export const WANT_OPTIONS: string[] = [
  'Escape this world',
  'Revenge for betrayal',
  'Protect a loved one',
  'Clear their name',
  'Rise to the top',
  'Win someone’s love',
  'Uncover the truth',
  'Save the community',
  'Survive the night',
  'Redemption / Forgiveness',
  'Pull off the score',
  'Prove themselves worthy',
  'Keep a dark secret',
  'Break free from addiction',
  'Find someone missing',
];

export const CONFLICT_BLUEPRINTS: ConflictBlueprint[] = [
  {
    id: 'corrupt_system',
    label: 'Corrupt System / Drug Syndicate',
    suggestedSideQuests: ['Underground Informant', 'Undercover Infiltration', 'Protecting an Innocent Witness'],
    suggestedFights: ['Warehouse / Night Raid', 'Public Exposure / Trial', 'Trap Backfires (All Is Lost)'],
    suggestedResults: ['System Falls', 'Bitter Victory (Heavy Cost)', 'Hero Becomes the Villain'],
    suggestedConclusions: ['Leaving the Old World Behind', 'Cycle Repeats with New Face', 'Justice Served (Imperfect)'],
  },
  {
    id: 'betrayal',
    label: 'Betrayal by Trusted Ally',
    suggestedSideQuests: ['Searching for Missing Evidence', 'Mentor’s Hidden Secret', 'Unlikely Ally Recruited'],
    suggestedFights: ['Final Betrayal Twist', 'One-on-One Moral Reckoning', 'Emotional Breakdown & Confession'],
    suggestedResults: ['Pyrrhic Revenge (Empty Win)', 'Tragic Defeat', 'Unlikely Reconciliation'],
    suggestedConclusions: ['Quiet Acceptance', 'Alone at the Top', 'Normal Life Forever Changed'],
  },
  {
    id: 'rival',
    label: 'Ruthless Rival / Nemesis',
    suggestedSideQuests: ['Failed Heist / Wrong Turn', 'Rebuilding Broken Trust', 'Unlikely Ally Recruited'],
    suggestedFights: ['All-Out Physical Showdown', 'Outsmarting the Boss', 'Public Exposure / Trial'],
    suggestedResults: ['Clean Triumph', 'Bitter Victory (Heavy Cost)', 'Open Ambiguous Ending'],
    suggestedConclusions: ['Hidden Hope / Sequel Seed', 'Leaving the Old World Behind', 'Quiet Acceptance'],
  },
  {
    id: 'forbidden_love',
    label: 'Forbidden Love / Family Divide',
    suggestedSideQuests: ['Past Love Returns', 'Family Crisis at Home', 'Keep It Hidden Under Pressure'],
    suggestedFights: ['Emotional Breakdown & Confession', 'Forced to Sacrifice an Ally', 'Hostage / Rescue Gamble'],
    suggestedResults: ['Bittersweet Separation', 'Escape & Fresh Start', 'Sacrifice for Others'],
    suggestedConclusions: ['Bittersweet Reunion', 'Leaving the Old World Behind', 'Normal Life Forever Changed'],
  },
  {
    id: 'debt_clock',
    label: 'Debt / Ticking Clock',
    suggestedSideQuests: ['Failed Heist / Wrong Turn', 'Underground Informant', 'Borrowing From the Wrong Person'],
    suggestedFights: ['Warehouse / Night Raid', 'Trap Backfires (All Is Lost)', 'Outsmarting the Boss'],
    suggestedResults: ['Escape & Fresh Start', 'Bitter Victory (Heavy Cost)', 'Tragic Defeat'],
    suggestedConclusions: ['Normal Life Forever Changed', 'Hidden Hope / Sequel Seed', 'Quiet Acceptance'],
  },
  {
    id: 'double_life',
    label: 'Double Life / Secret Exposed',
    suggestedSideQuests: ['Mentor’s Hidden Secret', 'Protecting an Innocent Witness', 'Family Crisis at Home'],
    suggestedFights: ['Public Exposure / Trial', 'Emotional Breakdown & Confession', 'Final Betrayal Twist'],
    suggestedResults: ['Open Ambiguous Ending', 'Bitter Victory (Heavy Cost)', 'Sacrifice for Others'],
    suggestedConclusions: ['Leaving the Old World Behind', 'Quiet Acceptance', 'Cycle Repeats with New Face'],
  },
  {
    id: 'moral_dilemma',
    label: 'Moral Dilemma (One vs Many)',
    suggestedSideQuests: ['Protecting an Innocent Witness', 'Rebuilding Broken Trust', 'Searching for Missing Evidence'],
    suggestedFights: ['One-on-One Moral Reckoning', 'Forced to Sacrifice an Ally', 'Public Exposure / Trial'],
    suggestedResults: ['Sacrifice for Others', 'Pyrrhic Revenge (Empty Win)', 'Clean Triumph'],
    suggestedConclusions: ['Justice Served (Imperfect)', 'Normal Life Forever Changed', 'Quiet Acceptance'],
  },
  {
    id: 'power_struggle',
    label: 'Power Struggle Inside Group',
    suggestedSideQuests: ['Undercover Infiltration', 'Unlikely Ally Recruited', 'Mentor’s Hidden Secret'],
    suggestedFights: ['Final Betrayal Twist', 'Outsmarting the Boss', 'All-Out Physical Showdown'],
    suggestedResults: ['Hero Becomes the Villain', 'System Falls', 'Bitter Victory (Heavy Cost)'],
    suggestedConclusions: ['Alone at the Top', 'Cycle Repeats with New Face', 'Hidden Hope / Sequel Seed'],
  },
  {
    id: 'law_closing_in',
    label: 'Law Closing In',
    suggestedSideQuests: ['Searching for Missing Evidence', 'Underground Informant', 'Failed Heist / Wrong Turn'],
    suggestedFights: ['Warehouse / Night Raid', 'Public Exposure / Trial', 'Trap Backfires (All Is Lost)'],
    suggestedResults: ['Escape & Fresh Start', 'Tragic Defeat', 'Open Ambiguous Ending'],
    suggestedConclusions: ['Justice Served (Imperfect)', 'Leaving the Old World Behind', 'Hidden Hope / Sequel Seed'],
  },
  {
    id: 'guilt_addiction',
    label: 'Internal Guilt / Addiction',
    suggestedSideQuests: ['Family Crisis at Home', 'Past Love Returns', 'Rebuilding Broken Trust'],
    suggestedFights: ['Emotional Breakdown & Confession', 'One-on-One Moral Reckoning', 'Trap Backfires (All Is Lost)'],
    suggestedResults: ['Clean Triumph', 'Sacrifice for Others', 'Tragic Defeat'],
    suggestedConclusions: ['Quiet Acceptance', 'Bittersweet Reunion', 'Normal Life Forever Changed'],
  },
  {
    id: 'survival',
    label: 'Survival Against Violence',
    suggestedSideQuests: ['Unlikely Ally Recruited', 'Protecting an Innocent Witness', 'Failed Heist / Wrong Turn'],
    suggestedFights: ['All-Out Physical Showdown', 'Hostage / Rescue Gamble', 'Warehouse / Night Raid'],
    suggestedResults: ['Escape & Fresh Start', 'Bitter Victory (Heavy Cost)', 'Sacrifice for Others'],
    suggestedConclusions: ['Leaving the Old World Behind', 'Normal Life Forever Changed', 'Quiet Acceptance'],
  },
  {
    id: 'outsider',
    label: 'Identity Crisis / Outsider',
    suggestedSideQuests: ['Mentor’s Hidden Secret', 'Past Love Returns', 'Rebuilding Broken Trust'],
    suggestedFights: ['Emotional Breakdown & Confession', 'Public Exposure / Trial', 'One-on-One Moral Reckoning'],
    suggestedResults: ['Clean Triumph', 'Unlikely Reconciliation', 'Open Ambiguous Ending'],
    suggestedConclusions: ['Normal Life Forever Changed', 'Bittersweet Reunion', 'Hidden Hope / Sequel Seed'],
  },
];

export const STAGE_GENERIC_OPTIONS: Record<string, string[]> = {
  side_quest: [
    'Unlikely Ally Recruited',
    'Past Love Returns',
    'Failed Heist / Wrong Turn',
    'Underground Informant',
    'Mentor’s Hidden Secret',
    'Family Crisis at Home',
    'Protecting an Innocent Witness',
    'Undercover Infiltration',
    'Searching for Missing Evidence',
    'Rebuilding Broken Trust',
    'Keep It Hidden Under Pressure',
    'Borrowing From the Wrong Person',
  ],
  fight: [
    'Public Exposure / Trial',
    'All-Out Physical Showdown',
    'Warehouse / Night Raid',
    'Emotional Breakdown & Confession',
    'Trap Backfires (All Is Lost)',
    'Forced to Sacrifice an Ally',
    'Hostage / Rescue Gamble',
    'Final Betrayal Twist',
    'One-on-One Moral Reckoning',
    'Outsmarting the Boss',
  ],
  final_result: [
    'Bitter Victory (Heavy Cost)',
    'Clean Triumph',
    'Tragic Defeat',
    'Pyrrhic Revenge (Empty Win)',
    'Open Ambiguous Ending',
    'Sacrifice for Others',
    'Escape & Fresh Start',
    'System Falls',
    'Hero Becomes the Villain',
    'Unlikely Reconciliation',
    'Bittersweet Separation',
  ],
  conclusion: [
    'Quiet Acceptance',
    'Leaving the Old World Behind',
    'Cycle Repeats with New Face',
    'Bittersweet Reunion',
    'Justice Served (Imperfect)',
    'Hidden Hope / Sequel Seed',
    'Alone at the Top',
    'Normal Life Forever Changed',
  ],
};
