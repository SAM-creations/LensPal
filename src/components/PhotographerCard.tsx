import { Photographer } from '../types';
import { motion } from 'motion/react';
import { Star, MapPin, Heart } from 'lucide-react';
import React from 'react';

interface PhotographerCardProps {
  photographer: Photographer;
  onClick: (p: Photographer) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (e: React.MouseEvent, id: string) => void;
}

export function PhotographerCard({ photographer, onClick, isFavorite, onToggleFavorite }: PhotographerCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ 
        y: -12, 
        scale: 1.02,
        boxShadow: "0 25px 50px -12px rgba(251, 146, 60, 0.15)"
      }}
      onClick={() => onClick(photographer)}
      className="group cursor-pointer glass rounded-3xl overflow-hidden transition-shadow duration-500"
      id={`photographer-${photographer.id}`}
    >
      <div className="relative aspect-[3/4] overflow-hidden">
        <img
          src={photographer.profileImage}
          alt={photographer.name}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
          referrerPolicy="no-referrer"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60" />
        
        {onToggleFavorite && (
          <button 
            onClick={(e) => onToggleFavorite(e, photographer.id)}
            className="absolute top-4 right-4 z-10 p-2.5 bg-black/40 backdrop-blur-md rounded-full border border-white/10 text-white transition-all hover:bg-black/60 active:scale-95"
          >
            <Heart size={14} fill={isFavorite ? "#f97316" : "none"} className={isFavorite ? "text-orange-500" : "text-white/60"} />
          </button>
        )}

        <div className="absolute top-4 left-4">
           <span className="bg-white/10 backdrop-blur-md px-3 py-1 rounded-full text-[9px] uppercase tracking-widest border border-white/10 text-white/80">
             {photographer.specialty}
           </span>
        </div>
        <div className="absolute bottom-4 left-4 right-4">
          <h3 className="text-xl font-semibold text-white tracking-tight leading-tight">{photographer.name}</h3>
        </div>
      </div>
      <div className="p-5 flex justify-between items-center">
        <div className="flex items-center gap-2 text-white/40 text-[10px] uppercase tracking-widest">
          <MapPin size={10} />
          <span>{photographer.location}</span>
        </div>
        <div className="flex items-center gap-1">
          <Star size={10} className="text-orange-400 fill-orange-400" />
          <span className="text-white text-xs font-semibold">{photographer.rating}</span>
        </div>
      </div>
    </motion.div>
  );
}
