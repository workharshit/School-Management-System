'use client';

import React, { useState } from 'react';

interface EventItem {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  displayDate: string;
  displayTime: string;
  location: string;
  targetAudience: 'all' | 'students' | 'parents' | 'public';
}

const upcomingEvents: EventItem[] = [
  {
    id: 'evt-1',
    title: 'Admissions Open House & Campus Tour',
    description: 'Explore classrooms and science labs, meet faculty deans, and review curriculum roadmaps for academic year 2026–27.',
    startDate: '2026-10-03T10:00:00',
    endDate: '2026-10-03T13:00:00',
    displayDate: 'Saturday, Oct 03, 2026',
    displayTime: '10:00 AM – 1:00 PM',
    location: 'Main Auditorium',
    targetAudience: 'public'
  },
  {
    id: 'evt-2',
    title: 'Annual Inter-House Sports Meet',
    description: 'Three days of athletic competition, track and field finals, and march-past ceremonies.',
    startDate: '2026-10-12T08:30:00',
    endDate: '2026-10-14T16:00:00',
    displayDate: 'Oct 12 – 14, 2026',
    displayTime: '8:30 AM – 4:00 PM',
    location: 'Athletic Fields',
    targetAudience: 'all'
  },
  {
    id: 'evt-3',
    title: 'Parent-Teacher Conference (Term 1)',
    description: 'One-on-one progress discussions between parents and class teachers for Kindergarten through Grade XII.',
    startDate: '2026-10-24T09:00:00',
    endDate: '2026-10-24T14:00:00',
    displayDate: 'Saturday, Oct 24, 2026',
    displayTime: '9:00 AM – 2:00 PM',
    location: 'Designated Classrooms',
    targetAudience: 'parents'
  },
  {
    id: 'evt-4',
    title: 'Cultural Festival & Art Exhibition',
    description: 'Celebration of traditional performing arts, rangoli exhibitions, and student dramatic performances.',
    startDate: '2026-11-06T10:00:00',
    endDate: '2026-11-06T14:30:00',
    displayDate: 'Friday, Nov 06, 2026',
    displayTime: '10:00 AM – 2:30 PM',
    location: 'Amphitheatre',
    targetAudience: 'all'
  }
];

export default function EventsPage() {
  const [filter, setFilter] = useState<'all' | 'students' | 'parents' | 'public'>('all');

  const filteredEvents = filter === 'all'
    ? upcomingEvents
    : upcomingEvents.filter(e => e.targetAudience === filter || e.targetAudience === 'all');

  const downloadIcs = (event: EventItem) => {
    const formatIcsDate = (dateStr: string) => dateStr.replace(/[-:]/g, '') + 'Z';

    const icsContent = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//Public School//Calendar//EN',
      'BEGIN:VEVENT',
      `UID:${event.id}@publicschool.example.org`,
      `DTSTAMP:${formatIcsDate(new Date().toISOString().split('.')[0])}`,
      `DTSTART:${formatIcsDate(event.startDate)}`,
      `DTEND:${formatIcsDate(event.endDate)}`,
      `SUMMARY:${event.title}`,
      `DESCRIPTION:${event.description}`,
      `LOCATION:${event.location}`,
      'STATUS:CONFIRMED',
      'END:VEVENT',
      'END:VCALENDAR'
    ].join('\r\n');

    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', `${event.id}.ics`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-16 py-12 sm:py-16">
      {/* Header */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <span className="text-xs font-semibold text-brand-600 uppercase tracking-wider">
            Calendar
          </span>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900">
            Upcoming events & dates.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed">
            Stay updated with school events, parent conferences, and athletic meets.
          </p>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'parents', 'students', 'public'] as const).map((cat) => (
            <button
              key={cat}
              onClick={() => setFilter(cat)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium capitalize transition-colors ${
                filter === cat
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              }`}
            >
              {cat === 'all' ? 'All Audiences' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Events List */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
        {filteredEvents.map((evt) => (
          <div
            key={evt.id}
            className="bg-white rounded-xl border border-slate-200/80 p-6 sm:p-7 shadow-sm hover:border-slate-300 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
          >
            <div className="space-y-2 max-w-xl">
              <div className="flex items-center space-x-2 text-xs text-slate-500">
                <span className="font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 rounded capitalize">
                  {evt.targetAudience}
                </span>
                <span>&bull;</span>
                <span className="font-medium text-slate-900">{evt.displayDate}</span>
                <span>&bull;</span>
                <span>{evt.displayTime}</span>
              </div>

              <h2 className="text-lg font-bold text-slate-900">
                {evt.title}
              </h2>

              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {evt.description}
              </p>

              <div className="text-xs text-slate-400">
                Location: {evt.location}
              </div>
            </div>

            <div className="shrink-0 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => downloadIcs(evt)}
                className="w-full sm:w-auto px-4 py-2 rounded-full border border-slate-200 text-slate-700 font-medium text-xs hover:bg-slate-50 hover:border-slate-300 transition-all"
              >
                Add to Calendar (.ics)
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
