export const serviceCategories = [
  {
    title: 'Sales',
    description: 'Jewellery for weddings, festivals, special occasions, and everyday wear.',
  },
  {
    title: 'Repair and Maintenance',
    description: 'Ask our team about jewellery repair and maintenance.',
  },
  {
    title: 'Financial & Exchange Service',
    description: 'Contact us to discuss financial and jewellery exchange services.',
  },
  {
    title: 'Specialized Services',
    description: 'Customisation, stone setting, after-sales service, and home delivery.',
    items: ['Customisation', 'Stone setting', 'After-sales service', 'Home delivery'],
  },
];

export const showroomOpeningHours = [
  'Friday: 9:45 AM - 7:15 PM',
  'Saturday: 9:45 AM - 7:15 PM',
  'Sunday: 9:45 AM - 12:00 PM',
  'Monday: 9:45 AM - 7:15 PM',
  'Tuesday: 9:45 AM - 7:15 PM',
  'Wednesday: 9:45 AM - 7:15 PM',
  'Thursday: 9:45 AM - 7:15 PM',
].join('\n');

const showroomWeekdays = [
  ['monday', 'Mon'],
  ['tuesday', 'Tue'],
  ['wednesday', 'Wed'],
  ['thursday', 'Thu'],
  ['friday', 'Fri'],
  ['saturday', 'Sat'],
  ['sunday', 'Sun'],
] as const;

export function summarizeShowroomHours(hours: string) {
  const entries = hours
    .split(/\r?\n/)
    .map((line) => {
      const match = line.trim().match(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\b\s*:?\s*(.*)$/i);
      return match
        ? { day: match[1].toLowerCase(), time: match[2] }
        : { day: '', time: line.trim() };
    })
    .filter(({ day, time }) => day || time);
  const hoursByDay = new Map(entries.map(({ day, time }) => [day, time]));
  const groups: Array<{ days: string[]; time: string; lastDayIndex: number }> = [];

  showroomWeekdays.forEach(([key, label], index) => {
    const time = hoursByDay.get(key);
    if (!time) return;
    const previous = groups[groups.length - 1];
    if (previous && previous.time === time && previous.lastDayIndex === index - 1) {
      previous.days.push(label);
      previous.lastDayIndex = index;
    } else {
      groups.push({ days: [label], time, lastDayIndex: index });
    }
  });

  const formatTime = (time: string) => time
    .replace(/\s*[-–]\s*/g, '–')
    .replace(/:00(?=\s*[AP]M\b)/gi, '');

  return [
    ...groups.map(({ days, time }) => ({
      days: days.length > 1 ? `${days[0]}–${days[days.length - 1]}` : days[0],
      time: formatTime(time),
    })),
    ...entries.filter(({ day }) => !day).map(({ time }) => ({ days: 'Hours', time: formatTime(time) })),
  ];
}
