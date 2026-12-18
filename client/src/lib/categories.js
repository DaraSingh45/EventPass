// Must match CATEGORIES in server/src/models/Event.js
export const CATEGORIES = ['Tech', 'Cultural', 'Sports', 'Workshop', 'Seminar', 'Music', 'Other']

const COLORS = {
  Tech: '#5B8CFF',
  Cultural: '#FF6FB5',
  Sports: '#3DDC97',
  Workshop: '#FFB020',
  Seminar: '#A78BFA',
  Music: '#FF7A45',
  Other: '#94A3B8',
}

export const categoryColor = (category) => COLORS[category] || COLORS.Other
