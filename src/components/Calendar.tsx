import { useState } from 'react';
import { 
  format, 
  addMonths, 
  subMonths, 
  startOfMonth, 
  endOfMonth, 
  startOfWeek, 
  endOfWeek, 
  isSameMonth, 
  isSameDay, 
  addDays, 
  eachDayOfInterval,
  parseISO
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';

interface CalendarProps {
  bookedDates: string[]; // ISO strings
  selectedDate?: string;
  onDateSelect?: (date: string) => void;
  title?: string;
}

export function Calendar({ bookedDates, selectedDate, onDateSelect, title }: CalendarProps) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const onDateClick = (day: Date) => {
    if (onDateSelect) {
      onDateSelect(format(day, 'yyyy-MM-dd'));
    }
  };

  const header = () => {
    return (
      <div className="flex justify-between items-center mb-8 px-2">
        <div>
          {title && <p className="text-[10px] uppercase tracking-[0.2em] text-white/40 mb-1">{title}</p>}
          <h3 className="text-xl font-light tracking-tight italic font-serif">
            {format(currentMonth, 'MMMM yyyy')}
          </h3>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="p-2 hover:bg-white/5 rounded-full transition-colors text-white/60 hover:text-white border border-white/10"
          >
            <ChevronLeft size={18} />
          </button>
          <button
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="p-2 hover:bg-white/5 rounded-full transition-colors text-white/60 hover:text-white border border-white/10"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    );
  };

  const daysOfWeek = () => {
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return (
      <div className="grid grid-cols-7 mb-4">
        {days.map((day) => (
          <div key={day} className="text-center text-[10px] uppercase tracking-widest text-white/20 font-bold">
            {day}
          </div>
        ))}
      </div>
    );
  };

  const cells = () => {
    const monthStart = startOfMonth(currentMonth);
    const monthEnd = endOfMonth(monthStart);
    const startDate = startOfWeek(monthStart);
    const endDate = endOfWeek(monthEnd);

    const dateFormat = 'd';
    const rows = [];

    let days = [];
    let day = startDate;
    let formattedDate = '';

    while (day <= endDate) {
      for (let i = 0; i < 7; i++) {
        formattedDate = format(day, dateFormat);
        const cloneDay = day;
        const isoStr = format(day, 'yyyy-MM-dd');
        const isBooked = bookedDates.includes(isoStr);
        const isSelected = selectedDate === isoStr;
        const isDisabled = !isSameMonth(day, monthStart);

        days.push(
          <div
            key={day.toString()}
            className={cn(
              "relative aspect-square flex items-center justify-center text-sm transition-all rounded-xl cursor-pointer group m-0.5",
              isDisabled ? "text-white/10 pointer-events-none" : "text-white/60 hover:text-white",
              isBooked && "bg-orange-500/10 text-orange-400 border border-orange-500/20",
              isSelected && "bg-white text-black font-bold ring-4 ring-white/10 z-10"
            )}
            onClick={() => !isDisabled && onDateClick(cloneDay)}
          >
            <span className="relative z-10">{formattedDate}</span>
            {isBooked && !isSelected && (
              <div className="absolute bottom-2 w-1 h-1 bg-orange-400 rounded-full" />
            )}
            {!isBooked && !isSelected && !isDisabled && (
              <div className="absolute inset-0 bg-white/0 group-hover:bg-white/5 rounded-xl transition-colors" />
            )}
          </div>
        );
        day = addDays(day, 1);
      }
      rows.push(
        <div className="grid grid-cols-7" key={day.toString()}>
          {days}
        </div>
      );
      days = [];
    }
    return <div className="calendar-body">{rows}</div>;
  };

  return (
    <div className="calendar-container p-6 glass rounded-3xl">
      {header()}
      {daysOfWeek()}
      {cells()}
    </div>
  );
}
