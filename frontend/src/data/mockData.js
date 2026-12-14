/**
 * Mock data representing authentic Indian regional film & theatre talent,
 * projects, and auditions centered in Pune and Mumbai.
 */

export const MOCK_ARTISTS = [
  {
    id: "art-1",
    name: "Tanvi Kulkarni",
    professions: ["Actor", "Theatre Artist"],
    city: "Pune",
    languages: ["Marathi", "Hindi", "English"],
    gender: "Female",
    headline: "Experimental Marathi theatre actor & screen performer",
    bio: "Over 8 years of intensive stagecraft across Pune's Natak repertory and independent Marathi cinema. Trained in physical theatre, vocal projection, and subtle on-camera character studies.",
    avatar: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
    coverImage: "https://images.unsplash.com/photo-1514306191717-452ec28c7814?auto=format&fit=crop&w=1600&q=80",
    skills: ["Classical Monologue", "Improvisation", "Vocal Modulations", "Physical Theatre", "Dialect Coaching"],
    availability: "Available Immediately",
    visibility: "public",
    experienceYears: 8,
    experiences: [
      {
        type: "theatre",
        title: "Wada Chirebandi",
        year: "2023",
        role: "Lead - Vahini",
        location: "Bharat Natya Mandir, Pune"
      },
      {
        type: "film",
        title: "Ghaat (Indie Feature)",
        year: "2022",
        role: "Supporting - Sunita",
        location: "PIFF Official Selection"
      },
      {
        type: "web",
        title: "Kothrud Files (Planet Marathi)",
        year: "2024",
        role: "Recurring - Ananya Deshpande",
        location: "Streaming"
      }
    ],
    media: [
      { type: "image", url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80", title: "Headshot - Dramatic" },
      { type: "image", url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80", title: "On-Stage Still" },
    ],
    featured: true,
  },
  {
    id: "art-2",
    name: "Sarang Deshpande",
    professions: ["Cinematographer", "Director of Photography"],
    city: "Mumbai",
    languages: ["Marathi", "Hindi", "English"],
    gender: "Male",
    headline: "Visual storyteller specializing in naturalistic lighting & anamorphic frames",
    bio: "FTII Pune alumnus with 10 feature and web projects. Known for nuanced low-light compositions that honor Mumbai's raw textures and Maharashtra's rural landscapes.",
    avatar: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80",
    coverImage: "https://images.unsplash.com/photo-1492691527719-9d1e07e534b4?auto=format&fit=crop&w=1600&q=80",
    skills: ["ARRI Alexa Mini LF", "Steadicam", "Vintage Lenses", "Color Grading (DaVinci)", "Guerilla Lighting"],
    availability: "Booking for Q2",
    visibility: "public",
    experienceYears: 11,
    experiences: [
      {
        type: "film",
        title: "Kasav Express",
        year: "2024",
        role: "Director of Photography",
        location: "National Film Award Nominee"
      },
      {
        type: "web",
        title: "Bhendi Bazaar Noir",
        year: "2023",
        role: "Cinematographer (6 Episodes)",
        location: "Major OTT"
      }
    ],
    media: [
      { type: "image", url: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80", title: "Profile Portrait" },
    ],
    featured: true,
  },
  {
    id: "art-3",
    name: "Radhika Joshi",
    professions: ["Singer", "Music Director"],
    city: "Pune",
    languages: ["Marathi", "Hindi"],
    gender: "Female",
    headline: "Hindustani classical vocalist & contemporary score composer",
    bio: "Kirana Gharana disciple blending Natyasangeet traditions with atmospheric contemporary synth scores. Composer for 4 award-winning Marathi short films and theatrical scores.",
    avatar: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80",
    coverImage: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1600&q=80",
    skills: ["Natyasangeet", "Hindustani Classical", "Logic Pro", "Harmonium", "Acoustic Arranging"],
    availability: "Available Immediately",
    visibility: "public",
    experienceYears: 7,
    experiences: [
      {
        type: "theatre",
        title: "Sangeet Devbabhali Reprise",
        year: "2023",
        role: "Music Director & Lead Vocalist",
        location: "Tilak Smarak Mandir, Pune"
      },
      {
        type: "film",
        title: "Kevada (Short)",
        year: "2024",
        role: "Original Score & Vocals",
        location: "MAMI Film Festival"
      }
    ],
    media: [
      { type: "image", url: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80", title: "Studio Portrait" }
    ],
    featured: true,
  },
  {
    id: "art-4",
    name: "Omkar Shinde",
    professions: ["Actor", "Dancer"],
    city: "Mumbai",
    languages: ["Marathi", "Hindi", "English"],
    gender: "Male",
    headline: "High-energy screen actor trained in Lavani, Folk & Martial Arts",
    bio: "Experienced in commercial cinema, television drama, and live theatrical dance productions. Adept at intense physical character roles, rural accents, and intense dialogue delivery.",
    avatar: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80",
    coverImage: "https://images.unsplash.com/photo-1508700115892-45ecd05ae2ad?auto=format&fit=crop&w=1600&q=80",
    skills: ["Traditional Folk Dance", "Lavani", "Action & Stunts", "Koli Dialect", "Stage Combat"],
    availability: "Available Immediately",
    visibility: "public",
    experienceYears: 6,
    experiences: [
      {
        type: "film",
        title: "Rani Phadachi",
        year: "2023",
        role: "Supporting Lead - Tukaram",
        location: "Theatrical Release"
      },
      {
        type: "theatre",
        title: "Moruchi Mavshi Revived",
        year: "2022",
        role: "Bandya",
        location: "Shivaji Mandir, Dadar"
      }
    ],
    media: [
      { type: "image", url: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=800&q=80", title: "Action Headshot" }
    ],
    featured: true,
  },
  {
    id: "art-5",
    name: "Pooja Sawant-Bhave",
    professions: ["Writer", "Editor"],
    city: "Pune",
    languages: ["Marathi", "Hindi", "English"],
    gender: "Female",
    headline: "Screenwriter & dramatic script editor for regional cinema",
    bio: "Specializing in character-driven narratives highlighting contemporary family dynamics, historical dramas, and realistic rural-urban migration stories.",
    avatar: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=800&q=80",
    coverImage: "https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=1600&q=80",
    skills: ["Script Doctoring", "Dialogue Writing", "Premiere Pro", "Subtitling (Marathi/English)", "Story Outlining"],
    availability: "Available from Dec",
    visibility: "public",
    experienceYears: 9,
    experiences: [
      {
        type: "film",
        title: "Paoolwaat (Feature)",
        year: "2023",
        role: "Screenplay & Dialogues",
        location: "State Award Winner"
      }
    ],
    media: [
      { type: "image", url: "https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=800&q=80", title: "Writer Profile" }
    ],
    featured: false,
  },
  {
    id: "art-6",
    name: "Vikram Gaikwad",
    professions: ["Actor"],
    city: "Kolhapur",
    languages: ["Marathi", "Hindi"],
    gender: "Male",
    headline: "Veteran character actor with 15+ years of intense regional theatre",
    bio: "Known for gritty, authoritative, and layered characters across Marathi cinema and state drama competitions. Powerful baritone and deep cultural dialect fluency.",
    avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=800&q=80",
    coverImage: "https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1600&q=80",
    skills: ["Baritone Voice Acting", "Malvani/Kolhapuri Accents", "Period Dramas", "Method Acting"],
    availability: "Available Immediately",
    visibility: "public",
    experienceYears: 15,
    experiences: [
      {
        type: "theatre",
        title: "Kattyar Kaljat Ghusli",
        year: "2021",
        role: "Khan Saheb (Touring)",
        location: "Multiple Cities"
      }
    ],
    media: [
      { type: "image", url: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=800&q=80", title: "Dramatic Portrait" }
    ],
    featured: false,
  }
];

export const MOCK_PROJECTS = [
  {
    id: "proj-1",
    title: "Sarangicha Sur (सारंगीचा सूर)",
    type: "Feature Film",
    producerName: "Aura Motion Pictures (Pune)",
    location: "Pune & Konkan",
    status: "Active Casting",
    description: "A sensitive period drama about an estranged family of Hindustani classical musicians reuniting in an ancestral Wada.",
    rolesCount: 4,
    deadline: "Dec 30, 2026",
    roles: [
      {
        id: "role-101",
        title: "Anandi (Female, 24-30)",
        requirement: "Trained in classical or semi-classical vocals, strong screen presence, fluent in Marathi.",
        shortlistedCount: 3,
      },
      {
        id: "role-102",
        title: "Keshav (Male, 45-55)",
        requirement: "Character actor with theatre background, commanding voice, comfortable holding traditional instruments.",
        shortlistedCount: 5,
      }
    ]
  },
  {
    id: "proj-2",
    title: "Ghatkopar Junction",
    type: "Web Series (Crime / Mystery)",
    producerName: "Mandala Media Lab (Mumbai)",
    location: "Mumbai",
    status: "Shortlisting",
    description: "An authentic 8-part investigative series following two sub-inspectors uncovering illegal port rackets.",
    rolesCount: 6,
    deadline: "Jan 15, 2027",
    roles: [
      {
        id: "role-201",
        title: "Inspector Sawant (Male, 32-40)",
        requirement: "Sharp physique, gritty delivery, fluent in Marathi and street Hindi.",
        shortlistedCount: 8,
      }
    ]
  }
];

export const STATS = {
  activeArtists: "1,240+",
  regionalProductions: "85+",
  successfulCastings: "420+",
  topHubs: ["Pune", "Mumbai", "Kolhapur", "Nashik"],
};
