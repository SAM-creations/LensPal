/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Camera, Calendar as CalendarIcon, LogIn, User, MapPin, Star, X, Check, LayoutDashboard, Search } from 'lucide-react';
import { auth, db } from './lib/firebase';
import { GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { collection, addDoc, serverTimestamp, doc, getDocFromServer, onSnapshot, query, where, updateDoc, orderBy, limit, deleteDoc } from 'firebase/firestore';
import { Photographer, Booking, AppNotification, Favorite } from './types';
import { PhotographerCard } from './components/PhotographerCard';
import { Calendar } from './components/Calendar';
import { cn } from './lib/utils';
import { format } from 'date-fns';
import { Bell, UserCircle, Briefcase, Heart, TrendingUp, DollarSign, Image as ImageIcon } from 'lucide-react';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if(error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Please check your Firebase configuration.");
    }
  }
}
testConnection();

const FEATURED_PHOTOGRAPHERS: Photographer[] = [
  {
    id: '1',
    name: 'Pranjal Baruah',
    bio: 'Capturing the ethereal beauty of the Brahmaputra and grand Assamese weddings. Specialized in cinematic storytelling and cultural heritage.',
    specialty: 'Wedding',
    dailyRate: 25000,
    profileImage: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=800&q=80',
    rating: 4.9,
    portfolio: [
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80'
    ],
    location: 'Guwahati, Assam'
  },
  {
    id: '2',
    name: 'Liza Das',
    bio: 'A street photographer with a keen eye for the vibrant life in Guwahati. Capturing raw, unscripted moments across the Northeast.',
    specialty: 'Street',
    dailyRate: 12000,
    profileImage: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=800&q=80',
    rating: 4.8,
    portfolio: [
      'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=800&q=80'
    ],
    location: 'Guwahati, Assam'
  },
  {
    id: '3',
    name: 'Rohan Phukan',
    bio: 'Masters of portrait and corporate imagery. Specialized in high-end editorial work for modern North-Eastern businesses.',
    specialty: 'Corporate',
    dailyRate: 18000,
    profileImage: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=800&q=80',
    rating: 5.0,
    portfolio: [
      'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=800&q=80'
    ],
    location: 'Dibrugarh, Assam'
  },
  {
    id: '4',
    name: 'Sarah Lyngdoh',
    bio: 'Candid moments in the hills of Shillong. Blending into your events to capture the soul of the North East.',
    specialty: 'Candid',
    dailyRate: 15000,
    profileImage: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=800&q=80',
    rating: 4.7,
    portfolio: [
      'https://images.unsplash.com/photo-1540575861501-7cf05a4b175a?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=800&q=80'
    ],
    location: 'Shillong, Meghalaya'
  }
];

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [selectedPhotographer, setSelectedPhotographer] = useState<Photographer | null>(null);
  const [selectedSpecialty, setSelectedSpecialty] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isBooking, setIsBooking] = useState(false);
  const [bookingDate, setBookingDate] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [showDashboard, setShowDashboard] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [isPhotographerMode, setIsPhotographerMode] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const specialties = ['All', 'Wedding', 'Events', 'Street', 'Portrait', 'Corporate', 'Candid'];
  const filteredPhotographers = FEATURED_PHOTOGRAPHERS.filter(p => {
    const matchesSpecialty = selectedSpecialty === 'All' || p.specialty === selectedSpecialty;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSpecialty && matchesSearch;
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) {
      setAllBookings([]);
      return;
    }

    const q = query(
      collection(db, 'bookings'), 
      where(isPhotographerMode ? 'photographerId' : 'clientId', '==', isPhotographerMode ? '1' : user.uid)
    );
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const bookingsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Booking[];
      setAllBookings(bookingsData);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'bookings');
    });
    return () => unsubscribe();
  }, [user, isPhotographerMode]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    const q = query(
      collection(db, 'notifications'), 
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(10)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const notifs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as AppNotification[];
      setNotifications(notifs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'notifications');
    });

    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (!user) {
      setFavorites([]);
      return;
    }

    const q = query(collection(db, 'favorites'), where('userId', '==', user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const favs = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Favorite[];
      setFavorites(favs);
    }, (error) => {
      handleFirestoreError(error, OperationType.LIST, 'favorites');
    });

    return () => unsubscribe();
  }, [user]);

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error('Login error:', error);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleToggleFavorite = async (e: React.MouseEvent, photographerId: string) => {
    e.stopPropagation();
    if (!user) {
      handleLogin();
      return;
    }

    const existingFav = favorites.find(f => f.photographerId === photographerId);

    try {
      if (existingFav) {
        await deleteDoc(doc(db, 'favorites', existingFav.id));
      } else {
        await addDoc(collection(db, 'favorites'), {
          userId: user.uid,
          photographerId: photographerId,
          createdAt: serverTimestamp()
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'favorites');
    }
  };

  const handleUpdateBookingStatus = async (bookingId: string, newStatus: string, clientId: string) => {
    try {
      const bookingRef = doc(db, 'bookings', bookingId);
      await updateDoc(bookingRef, { status: newStatus });

      // Create notification for client
      await addDoc(collection(db, 'notifications'), {
        userId: clientId,
        message: `Your booking for ${allBookings.find(b => b.id === bookingId)?.date} has been ${newStatus}.`,
        type: 'booking_update',
        read: false,
        createdAt: serverTimestamp()
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'bookings');
    }
  };

  const handleMarkNotificationRead = async (notifId: string) => {
    try {
      const notifRef = doc(db, 'notifications', notifId);
      await updateDoc(notifRef, { read: true });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'notifications');
    }
  };

  const handleBook = async () => {
    if (!user || !selectedPhotographer || !bookingDate) return;

    setIsBooking(true);
    try {
      await addDoc(collection(db, 'bookings'), {
        photographerId: selectedPhotographer.id,
        clientId: user.uid,
        date: bookingDate,
        status: 'pending',
        totalAmount: selectedPhotographer.dailyRate,
        createdAt: serverTimestamp()
      });
      setBookingSuccess(true);
      setTimeout(() => {
        setBookingSuccess(false);
        setSelectedPhotographer(null);
        setBookingDate('');
      }, 3000);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'bookings');
    } finally {
      setIsBooking(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-white font-sans selection:bg-orange-500/30 relative">
      {/* Background Decor */}
      <div className="fixed top-0 right-0 w-[60vw] h-[60vw] bg-orange-900/10 rounded-full blur-[120px] -z-10 animate-pulse pointer-events-none" />
      <div className="fixed bottom-0 left-0 w-[40vw] h-[40vw] bg-white/5 rounded-full blur-[100px] -z-10 pointer-events-none" />

      {/* Navbar */}
      <nav id="navbar" className="fixed top-0 left-0 right-0 z-50 px-6 py-8">
        <div className="max-w-7xl mx-auto flex justify-between items-center bg-white/5 backdrop-blur-xl border border-white/10 rounded-full px-8 py-3 translate-y-4">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-bold tracking-tighter font-serif italic text-white">LENSPAL</span>
          </div>
          <div className="flex items-center gap-4">
            {user ? (
              <div className="flex items-center gap-6">
                <div className="relative">
                  <button 
                    onClick={() => setShowNotifications(!showNotifications)}
                    className="relative p-2 text-white/60 hover:text-white transition-colors"
                  >
                    <Bell size={20} />
                    {notifications.filter(n => !n.read).length > 0 && (
                      <span className="absolute top-0 right-0 w-4 h-4 bg-orange-600 text-[8px] font-bold rounded-full flex items-center justify-center border-2 border-[#050505]">
                        {notifications.filter(n => !n.read).length}
                      </span>
                    )}
                  </button>

                  <AnimatePresence>
                    {showNotifications && (
                      <motion.div
                        initial={{ opacity: 0, y: 10, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 10, scale: 0.95 }}
                        className="absolute right-0 mt-4 w-80 glass rounded-2xl overflow-hidden border border-white/10 shadow-2xl z-50 p-4"
                      >
                        <h4 className="text-[10px] uppercase tracking-widest text-white/40 mb-4 px-2">Notifications</h4>
                        <div className="space-y-2 max-h-60 overflow-y-auto">
                          {notifications.length === 0 ? (
                            <p className="text-xs text-white/20 p-4 text-center">No notifications yet.</p>
                          ) : (
                            notifications.map(n => (
                              <div 
                                key={n.id} 
                                onClick={() => handleMarkNotificationRead(n.id)}
                                className={cn(
                                  "p-3 rounded-xl text-xs transition-colors cursor-pointer",
                                  n.read ? "bg-white/5 text-white/40" : "bg-white/10 text-white border border-white/10"
                                )}
                              >
                                {n.message}
                              </div>
                            ))
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <button 
                  onClick={() => setShowDashboard(true)}
                  className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-white/60 hover:text-white transition-colors"
                >
                  <LayoutDashboard size={14} />
                  Dashboard
                </button>
                <div className="hidden sm:flex flex-col items-end">
                   <span className="text-[10px] uppercase tracking-widest text-white/40 leading-none">Welcome back</span>
                   <span className="text-xs font-medium text-white">{user.displayName}</span>
                </div>
                <button onClick={handleLogout} className="pill hover:bg-white hover:text-black">Logout</button>
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center border border-white/20 text-xs font-bold ring-2 ring-white/5">
                  {user.displayName?.[0] || 'U'}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <button onClick={handleLogin} className="pill">Browse</button>
                <button 
                  onClick={handleLogin}
                  className="bg-white text-black px-6 py-2.5 text-[11px] font-bold uppercase tracking-widest rounded-full hover:bg-neutral-200 transition-all"
                >
                  Connect
                </button>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section id="hero" className="pt-52 pb-32 px-6 relative overflow-hidden">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-20 items-end">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className="lg:col-span-7"
          >
            <h1 className="text-[84px] sm:text-[110px] leading-[0.9] font-light tracking-tighter mb-10">
              Northeast Spirit,<br/>
              <span className="font-serif italic text-orange-400">uninterrupted.</span>
            </h1>
            <p className="text-xl text-white/50 font-light max-w-lg mb-12 leading-relaxed">
              The first platform dedicated to full-day professional photography in Assam and the Northeast. No hourly limits. Just documented presence for your most significant moments.
            </p>
            <div className="flex flex-wrap gap-6 items-center">
              <button 
                onClick={() => document.getElementById('marketplace')?.scrollIntoView({ behavior: 'smooth' })}
                className="bg-orange-600 hover:bg-orange-500 text-white px-10 py-5 font-bold text-xs tracking-widest uppercase rounded-full transition-all shadow-xl shadow-orange-900/20"
              >
                Book for ₹12,000/Day
              </button>
              <div className="flex items-center gap-4 text-xs font-medium uppercase tracking-widest text-white/60 ml-4">
                <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_12px_rgba(34,197,94,0.6)]"></div>
                <span>128 Artists Available Now</span>
              </div>
            </div>
          </motion.div>
          
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 1, ease: "easeOut", delay: 0.2 }}
            className="lg:col-span-5 hidden lg:block"
          >
            <div className="relative">
              <div className="glass p-8 rounded-[40px] relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-32 h-32 bg-orange-900/20 blur-3xl -z-10 group-hover:bg-orange-900/40 transition-colors" />
                <div className="flex justify-between items-center mb-8">
                  <span className="text-[10px] uppercase tracking-widest text-white/40">Our Philosophy</span>
                  <Camera size={20} className="text-white/20" />
                </div>
                <div className="space-y-6">
                  <div className="flex gap-4">
                    <div className="text-3xl font-light italic font-serif text-orange-400">01</div>
                    <div>
                      <h4 className="text-sm font-semibold uppercase tracking-widest mb-1">Full Day Access</h4>
                      <p className="text-xs text-white/40 leading-relaxed">We don't count hours. We capture the entire narrative from dawn till dusk.</p>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <div className="text-3xl font-light italic font-serif text-orange-400">02</div>
                    <div>
                      <h4 className="text-sm font-semibold uppercase tracking-widest mb-1">Total Ownership</h4>
                      <p className="text-xs text-white/40 leading-relaxed">High-resolution originals and full commercial rights included in every day hire.</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* Grid Section */}
      <section id="marketplace" className="py-32 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-20 gap-8">
            <div className="max-w-xl">
              <span className="text-[11px] uppercase tracking-[0.4em] text-orange-400 font-bold mb-4 block">The Elite Collective</span>
              <h2 className="text-5xl sm:text-6xl font-light tracking-tight italic font-serif">Select your visionary.</h2>
            </div>
            <div className="flex flex-col items-end gap-6 flex-1">
              <div className="flex flex-col sm:flex-row items-end gap-4 w-full justify-end">
                <div className="relative w-full sm:w-80 order-2 sm:order-1">
                  <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-white/20" size={16} />
                  <input 
                    type="text"
                    placeholder="Search visionary by name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-full py-4 pl-14 pr-6 text-xs text-white placeholder:text-white/20 focus:outline-none focus:border-orange-500/50 focus:bg-white/10 transition-all uppercase tracking-widest font-bold"
                  />
                </div>
                <div className="flex flex-wrap justify-end gap-3 order-1 sm:order-2">
                  {specialties.map((s) => (
                    <button
                      key={s}
                      onClick={() => setSelectedSpecialty(s)}
                      className={cn(
                        "pill text-[9px] px-5 py-4",
                        selectedSpecialty === s 
                          ? "bg-white text-black border-white" 
                          : "text-white/40 hover:text-white"
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div className="glass px-6 py-3 rounded-full flex items-center gap-3">
                <span className="text-2xl font-bold">{filteredPhotographers.length}</span>
                <span className="text-[9px] uppercase tracking-widest text-white/30 leading-tight">Artists<br/>Matching</span>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <AnimatePresence mode="popLayout">
              {filteredPhotographers.map((p) => (
                <PhotographerCard 
                  key={p.id} 
                  photographer={p} 
                  onClick={(p) => setSelectedPhotographer(p)} 
                  isFavorite={favorites.some(f => f.photographerId === p.id)}
                  onToggleFavorite={handleToggleFavorite}
                />
              ))}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* Modal / Detail View */}
      <AnimatePresence>
        {showDashboard && user && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/95 backdrop-blur-3xl"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 30 }}
              className="bg-[#0a0a0a] border border-white/10 w-full max-w-4xl rounded-[40px] overflow-hidden relative p-12"
            >
              <button 
                onClick={() => setShowDashboard(false)}
                className="absolute top-8 right-8 z-10 p-4 bg-white/5 hover:bg-white/10 rounded-full text-white/60 hover:text-white transition-all border border-white/10"
              >
                <X size={24} />
              </button>

              <div className="flex justify-between items-center mb-12">
                <div>
                  <span className="text-[11px] uppercase tracking-[0.4em] text-orange-400 font-bold mb-4 block">
                    {isPhotographerMode ? 'Artist Console' : 'Client Dashboard'}
                  </span>
                  <h2 className="text-5xl font-light tracking-tighter italic font-serif">
                    {isPhotographerMode ? 'Manage Gigs' : 'Your Bookings'}
                  </h2>
                </div>
                <button 
                  onClick={() => setIsPhotographerMode(!isPhotographerMode)}
                  className="flex items-center gap-3 px-6 py-3 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-all text-[10px] uppercase tracking-widest font-bold"
                >
                  {isPhotographerMode ? (
                    <><UserCircle size={14} /> Switch to Client View</>
                  ) : (
                    <><Briefcase size={14} /> Switch to Artist Mode (Demo)</>
                  )}
                </button>
              </div>

              {isPhotographerMode && (
                <div className="grid grid-cols-3 gap-6 mb-12">
                  <div className="glass p-6 rounded-3xl">
                    <div className="flex items-center gap-4 text-white/40 mb-2">
                      <TrendingUp size={16} />
                      <span className="text-[10px] uppercase tracking-widest font-bold">Total Bookings</span>
                    </div>
                    <p className="text-3xl font-light font-serif italic">{allBookings.filter(b => b.status === 'completed').length}</p>
                  </div>
                  <div className="glass p-6 rounded-3xl">
                    <div className="flex items-center gap-4 text-white/40 mb-2">
                      <DollarSign size={16} />
                      <span className="text-[10px] uppercase tracking-widest font-bold">Earnings</span>
                    </div>
                    <p className="text-3xl font-light font-serif italic">₹{allBookings.filter(b => b.status === 'completed').reduce((sum, b) => sum + b.totalAmount, 0).toLocaleString()}</p>
                  </div>
                  <div className="glass p-6 rounded-3xl">
                    <div className="flex items-center gap-4 text-white/40 mb-2">
                      <ImageIcon size={16} />
                      <span className="text-[10px] uppercase tracking-widest font-bold">Status</span>
                    </div>
                    <p className="text-3xl font-light font-serif italic text-green-400 flex items-center gap-2">
                      Active
                      <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-12">
                <div>
                  {!isPhotographerMode && favorites.length > 0 && (
                    <div className="mb-12">
                      <div className="flex items-center gap-3 text-white/40 mb-6">
                        <Heart size={14} className="text-orange-400" />
                        <span className="text-[10px] uppercase tracking-widest font-bold">Favorite Artists</span>
                      </div>
                      <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide">
                        {favorites.map(fav => {
                          const photographer = FEATURED_PHOTOGRAPHERS.find(p => p.id === fav.photographerId);
                          if (!photographer) return null;
                          return (
                            <div 
                              key={fav.id}
                              onClick={() => {
                                setSelectedPhotographer(photographer);
                                setShowDashboard(false);
                              }}
                              className="flex-shrink-0 w-20 group cursor-pointer"
                            >
                              <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-white/10 group-hover:border-orange-500 transition-all">
                                <img src={photographer.profileImage} className="w-full h-full object-cover grayscale group-hover:grayscale-0" alt="fav" />
                              </div>
                              <p className="text-[8px] uppercase tracking-wider text-center mt-2 text-white/40 group-hover:text-white transition-colors">{photographer.name.split(' ')[0]}</p>
                            </div>
                          )
                        })}
                      </div>
                    </div>
                  )}
                  <Calendar 
                    title={isPhotographerMode ? "Gig Calendar" : "My Schedule"}
                    bookedDates={allBookings
                      .filter(b => b.status !== 'cancelled')
                      .map(b => b.date)
                    }
                  />
                </div>
                <div className="space-y-6 max-h-[50vh] overflow-y-auto pr-4">
                  <p className="text-[10px] uppercase tracking-widest text-white/40 font-bold">
                    {isPhotographerMode ? 'Incoming Requests' : 'Upcoming Engagements'}
                  </p>
                  {allBookings.length === 0 ? (
                    <p className="text-white/20 italic text-sm">No bookings found yet.</p>
                  ) : (
                    allBookings
                      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
                      .map(booking => {
                        const photographer = FEATURED_PHOTOGRAPHERS.find(p => p.id === booking.photographerId);
                        return (
                          <div key={booking.id} className="glass p-6 rounded-2xl flex justify-between items-center">
                            <div>
                              <p className="text-white font-medium">
                                {isPhotographerMode ? `Booking from client ${booking.clientId.slice(0, 5)}...` : (photographer?.name || 'Photographer')}
                              </p>
                              <p className="text-white/40 text-xs">{format(new Date(booking.date), 'MMMM d, yyyy')}</p>
                            </div>
                            <div className="text-right flex flex-col items-end gap-3">
                              <span className={cn(
                                "text-[9px] uppercase tracking-widest px-2 py-1 rounded-full border",
                                booking.status === 'pending' ? "border-orange-500/30 text-orange-400 bg-orange-500/5" : 
                                booking.status === 'confirmed' ? "border-blue-500/30 text-blue-400 bg-blue-500/5" :
                                booking.status === 'completed' ? "border-green-500/30 text-green-400 bg-green-500/5" :
                                "border-red-500/30 text-red-400 bg-red-500/5"
                              )}>
                                {booking.status}
                              </span>

                              {isPhotographerMode && booking.status === 'pending' && (
                                <div className="flex gap-2">
                                  <button 
                                    onClick={() => handleUpdateBookingStatus(booking.id, 'confirmed', booking.clientId)}
                                    className="p-2 bg-green-500/20 text-green-400 rounded-lg hover:bg-green-500/30 transition-colors"
                                  >
                                    <Check size={14} />
                                  </button>
                                  <button 
                                    onClick={() => handleUpdateBookingStatus(booking.id, 'cancelled', booking.clientId)}
                                    className="p-2 bg-red-500/20 text-red-400 rounded-lg hover:bg-red-500/30 transition-colors"
                                  >
                                    <X size={14} />
                                  </button>
                                </div>
                              )}
                              {isPhotographerMode && booking.status === 'confirmed' && (
                                <button 
                                  onClick={() => handleUpdateBookingStatus(booking.id, 'completed', booking.clientId)}
                                  className="text-[9px] uppercase tracking-widest text-green-400 hover:underline"
                                >
                                  Mark Completed
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}

        {selectedPhotographer && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/95 backdrop-blur-3xl overflow-y-auto"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 30 }}
              className="bg-[#0a0a0a] border border-white/10 w-full max-w-6xl my-auto rounded-[40px] overflow-hidden relative shadow-2xl shadow-black"
            >
              <button 
                onClick={() => setSelectedPhotographer(null)}
                className="absolute top-8 right-8 z-10 p-4 bg-white/5 hover:bg-white/10 rounded-full text-white/60 hover:text-white transition-all border border-white/10"
              >
                <X size={24} />
              </button>

              <div className="grid grid-cols-1 lg:grid-cols-12 h-fit lg:h-[80vh]">
                <div className="lg:col-span-5 p-8 md:p-14 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/5">
                  <div>
                    <span className="text-[11px] uppercase tracking-[0.4em] text-orange-400 font-bold mb-6 block">Artist Profile</span>
                    <h2 className="text-6xl font-light tracking-tighter mb-8 italic font-serif leading-tight">{selectedPhotographer.name}</h2>
                    
                    <div className="flex flex-wrap items-center gap-6 mb-12">
                      <div className="pill border-orange-500/30 text-orange-400">{selectedPhotographer.specialty}</div>
                      <div className="flex items-center gap-2 text-white/40 uppercase tracking-widest text-[10px]">
                        <Star size={12} className="text-orange-400 fill-orange-400" />
                        <span>{selectedPhotographer.rating} Excellence Score</span>
                      </div>
                    </div>

                    <p className="text-white/50 text-lg font-light leading-relaxed mb-12 max-w-md">
                      {selectedPhotographer.bio}
                    </p>
                  </div>
                  
                  <div className="glass p-8 rounded-3xl">
                    <div className="flex justify-between items-end mb-8">
                       <div>
                         <p className="text-[9px] uppercase tracking-widest text-white/40 mb-1 leading-none">Standard Day Rate</p>
                         <p className="text-4xl font-light tracking-tight">${selectedPhotographer.dailyRate}</p>
                       </div>
                       <div className="text-right">
                         <MapPin size={16} className="text-orange-400 ml-auto mb-1" />
                         <p className="text-xs font-medium uppercase tracking-widest">{selectedPhotographer.location}</p>
                       </div>
                    </div>

                    <div className="mb-8">
                      <Calendar 
                        title="Photographer Availability"
                        bookedDates={allBookings
                          .filter(b => b.photographerId === selectedPhotographer.id && b.status !== 'cancelled')
                          .map(b => b.date)
                        }
                        selectedDate={bookingDate}
                        onDateSelect={(date) => {
                          const isAlreadyBooked = allBookings.some(b => b.photographerId === selectedPhotographer.id && b.date === date && b.status !== 'cancelled');
                          if (!isAlreadyBooked) {
                            setBookingDate(date);
                          }
                        }}
                      />
                    </div>

                    {bookingSuccess ? (
                      <motion.div 
                        initial={{ scale: 0.8, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        className="bg-green-500/10 text-green-400 p-6 flex flex-col items-center justify-center text-center border border-green-500/20 rounded-2xl"
                      >
                        <Check size={40} className="mb-2" />
                        <p className="text-lg font-bold">Request Finalized</p>
                        <p className="text-xs opacity-60">The artist has been notified of your interest.</p>
                      </motion.div>
                    ) : (
                      <div className="space-y-4">
                        {!user ? (
                          <button 
                            onClick={handleLogin}
                            className="w-full py-5 bg-white text-black text-xs uppercase tracking-widest font-bold hover:bg-neutral-200 transition-all rounded-2xl"
                          >
                            Authenticate to Book
                          </button>
                        ) : (
                          <div className="space-y-6">
                           <button 
                            disabled={!bookingDate || isBooking}
                            onClick={handleBook}
                            className={cn(
                              "w-full py-5 text-xs uppercase tracking-widest font-bold transition-all rounded-2xl",
                              !bookingDate || isBooking ? "bg-white/5 text-white/20 cursor-not-allowed" : "bg-orange-600 text-white hover:bg-orange-500 shadow-xl shadow-orange-900/20"
                            )}
                          >
                            {isBooking ? 'Processing Request...' : bookingDate ? `Book for ${format(new Date(bookingDate), 'MMM d, yyyy')}` : 'Select a Date'}
                          </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="lg:col-span-7 bg-[#050505] p-8 md:p-14 overflow-y-auto">
                  <span className="text-[11px] uppercase tracking-[0.4em] text-white/30 font-bold mb-10 block">Portfolio Anthology</span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {selectedPhotographer.portfolio.map((img, idx) => (
                      <div 
                        key={idx} 
                        onClick={() => setLightboxImage(img)}
                        className={cn(
                          "rounded-[32px] overflow-hidden group relative cursor-zoom-in",
                          idx % 3 === 0 ? "md:col-span-2 aspect-[21/9]" : "aspect-[3/4]"
                        )}
                      >
                        <img 
                          src={img} 
                          alt="Work" 
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-1000" 
                          referrerPolicy="no-referrer"
                        />
                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                           <ImageIcon size={32} className="text-white opacity-0 group-hover:opacity-100 scale-50 group-hover:scale-100 transition-all duration-500" />
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-20 pt-10 border-t border-white/5 flex justify-between items-center text-white/20">
                     <div className="flex gap-8">
                        <div className="flex flex-col">
                           <span className="text-[10px] uppercase tracking-widest">Resolution</span>
                           <span className="text-white/60 text-xs font-medium">8K RAW UNCOMPRESSED</span>
                        </div>
                        <div className="flex flex-col">
                           <span className="text-[10px] uppercase tracking-widest">Rights</span>
                           <span className="text-white/60 text-xs font-medium">FULL COMMERCIAL OVERRIDE</span>
                        </div>
                     </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {lightboxImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxImage(null)}
            className="fixed inset-0 z-[200] bg-black/98 backdrop-blur-3xl flex items-center justify-center p-8 cursor-zoom-out"
          >
            <motion.button 
              className="absolute top-8 right-8 z-10 p-4 bg-white/5 hover:bg-white/10 rounded-full text-white/60 hover:text-white transition-all border border-white/10"
              onClick={() => setLightboxImage(null)}
            >
              <X size={24} />
            </motion.button>
            <motion.img 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              src={lightboxImage} 
              className="max-w-full max-h-full object-contain rounded-2xl shadow-2xl"
              alt="Lightbox"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="py-32 px-6 border-t border-white/5 bg-[#050505] relative overflow-hidden">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[80vw] h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-20">
          <div className="md:col-span-5">
            <h3 className="text-3xl font-bold tracking-tighter uppercase mb-10 italic font-serif leading-none">LENSPAL</h3>
            <p className="text-white/30 font-light text-lg leading-relaxed mb-12 max-w-sm">
              Capturing the raw essence of human connection. The world's first platform dedicated to the uninterrupted story.
            </p>
            <div className="flex gap-4">
              <div className="w-12 h-12 rounded-full border border-white/10 flex items-center justify-center hover:border-white transition-colors cursor-pointer">
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
              <div className="w-12 h-12 rounded-full border border-white/10 flex items-center justify-center hover:border-white transition-colors cursor-pointer">
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
              <div className="w-12 h-12 rounded-full border border-white/10 flex items-center justify-center hover:border-white transition-colors cursor-pointer">
                <div className="w-2 h-2 rounded-full bg-white" />
              </div>
            </div>
          </div>
          <div className="md:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-20">
            <div>
              <p className="text-[11px] uppercase tracking-[0.3em] text-orange-400 mb-8 font-bold">COLLECTIVE</p>
              <ul className="space-y-6 text-sm font-medium text-white/50">
                <li className="hover:text-white cursor-pointer transition-colors">Apply to Join</li>
                <li className="hover:text-white cursor-pointer transition-colors">The Vision</li>
                <li className="hover:text-white cursor-pointer transition-colors">Artist Portal</li>
                <li className="hover:text-white cursor-pointer transition-colors">Manifesto</li>
              </ul>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.3em] text-white/40 mb-8 font-bold">CONCIERGE</p>
              <ul className="space-y-6 text-sm font-medium text-white/50">
                <li className="hover:text-white cursor-pointer transition-colors">Corporate Booking</li>
                <li className="hover:text-white cursor-pointer transition-colors">Private Events</li>
                <li className="hover:text-white cursor-pointer transition-colors">Gift Experience</li>
                <li className="hover:text-white cursor-pointer transition-colors">Full Day FAQ</li>
              </ul>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto mt-32 pt-12 border-t border-white/5 flex flex-col sm:flex-row justify-between gap-8 items-center">
          <div className="flex gap-12 text-[10px] uppercase tracking-[0.3em] text-white/20 font-bold">
            <div>GUWAHATI</div>
            <div>SHILLONG</div>
            <div>DIBRUGARH</div>
            <div>IMPHAL</div>
          </div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-white/20 font-bold">© 2024 LENSPAL COLLECTIVE</p>
        </div>
      </footer>
    </div>
  );
}
