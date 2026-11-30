import React, { useState, useMemo, useEffect } from "react";
import NavBar from "../ui/NavBar";
import Footer from "../ui/Footer";
import axiosInstance from "../instances/Axiosinstances";
import { Link } from "react-router-dom";
import useAuthorCommunity from "../hooks/useAuthorCommunity";
import CommunityCardSkeleton from "../components/loaders/CommunityCardSkeleton";
import toast from "../components/toaster/Toast";
import { getItem } from "../utils/encode";
import formatCount from "../utils/NumberConversion";
import { motion, AnimatePresence } from "framer-motion";
import {
  TbBrain,
  TbShieldLock,
  TbChartDots,
  TbSparkles,
  TbWorldWww,
  TbBulb,
  TbTrophy,
  TbCrown,
  TbFlame,
  TbUsers,
  TbFileText,
  TbFlame as TbFlameFilter,
  TbClockHour4,
  TbSparkles as TbSparklesFilter,
} from "react-icons/tb";
import { AiOutlineUsergroupAdd } from "react-icons/ai";

import { initials, avatarColor } from "../utils/ProfileAvatar";
import useGetCommunityStats from "../hooks/techCommunity/useGetCommunityStats";
import { FILTERS } from "../utils/techCommunityFilters";
import { filterCommunities } from "../utils/filterCommunities";
import useTopContributors from "../hooks/admins/useTopContributors";
import { getLast3MonthsName } from "../utils/dateFunction";
import TopContributorsSkeleton from "../components/loaders/dashboard/TopContributorsSkeleton";
import TechCommunityTopContributorsSkeleton from "../components/loaders/TechCommunityTopContributorsSkeleton";
import BadgeIcons from "../components/achievements/BadgeIcons";
import RecentVisit from "../components/RecentVisit";
import * as TbIcons from "react-icons/tb";
import { deriveGradient } from "../utils/bannerTheme";
import PerformanceTracker from "../components/performancetracker/PerformanceTracker";
import useStreak from "../hooks/performanceTracker/useStreak";
import { isImpersonating } from "../hooks/director/Useimpersonation";
import CommunityShareMenu from "../components/CommunityShareMenu";
import { communityPath } from "../utils/shareCommunity";

const streakSample = {
  currentStreak: 4,
  longestStreak: 9,
  lastActiveDate: "2026-07-18",
};

// ── Per-domain visual identity — icon + accent color ───────────────────────
const domainStyle = {
  "AI/ML": { icon: TbBrain, from: "#0d9488", to: "#0f766e" },
  "Cyber Security": { icon: TbShieldLock, from: "#7c3aed", to: "#6d28d9" },
  "Data Science": { icon: TbChartDots, from: "#059669", to: "#047857" },
  GenAI: { icon: TbSparkles, from: "#ea580c", to: "#c2410c" },
  "Web Development": { icon: TbWorldWww, from: "#2563eb", to: "#1d4ed8" },
};
const defaultStyle = { icon: TbBulb, from: "#0d9488", to: "#0f766e" };
const getDomainStyle = (name) => domainStyle[name] || defaultStyle;

function TechCommunityLanding() {
  const email = getItem("email");
  const role = getItem("role");
  const authorId = getItem("authorId")
  const [filter, setFilter] = useState("current_month");
  const [limit, setLimit] = useState(10);
  const months = getLast3MonthsName();
  const { topContributors, topContributorsLoading } = useTopContributors(
    email,
    limit,
    filter,
  );

  // ── real membership toggle logic — unchanged from before ──
  const { setAuthorCommunity } = useAuthorCommunity(email);
  const { communityStats, statsLoader, setcommunityStats, getCommunityStats } =
    useGetCommunityStats();

  const loading = false; // swap for your hook's loading flag

  const [loadingDomains, setLoadingDomains] = useState(new Set());
  const [staleDomains, setStaleDomains] = useState(new Set());
  const [activeFilter, setActiveFilter] = useState("all");
  const {streakData, streakLoader, getStreakDetails} = useStreak(authorId)

  useEffect(()=>{
    getStreakDetails()
  },[authorId])

  // const updateCommunity = async (techCommunityName, communityId) => {
  //   if (loadingDomains.has(techCommunityName)) return;

  //   setLoadingDomains((prev) => new Set(prev).add(techCommunityName));

  //   const isJoined = authorCommunity?.includes(techCommunityName);

  //   try {
  //     const response = await axiosInstance.put(
  //       "/blog/author/control/updateCommunity",
  //       { email, techcommunity: techCommunityName },
  //     );

  //     // optimistic update — legacy community array
  //     if (isJoined) {
  //       setAuthorCommunity((prev) =>
  //         prev.filter((c) => c !== techCommunityName),
  //       );
  //     } else {
  //       setAuthorCommunity((prev) => [
  //         ...new Set([...prev, techCommunityName]),
  //       ]);
  //     }

  //     // optimistic update — new landing page userRole per community
  //     setCommunities((prev) =>
  //       prev.map((c) =>
  //         c._id === communityId
  //           ? {
  //               ...c,
  //               userRole: isJoined ? null : "member",
  //               memberCount: c.memberCount + (isJoined ? -1 : 1),
  //             }
  //           : c,
  //       ),
  //     );

  //     if (response.status === 201) {
  //       toast[isJoined ? "info" : "success"](
  //         isJoined ? "Left" : "Joined",
  //         isJoined
  //           ? "You have left the community!"
  //           : "You have joined the community!",
  //       );
  //     }
  //   } catch (err) {
  //     console.log("error", err);
  //   } finally {
  //     setLoadingDomains((prev) => {
  //       const updated = new Set(prev);
  //       updated.delete(techCommunityName);
  //       return updated;
  //     });
  //   }
  // };

  // console.log("communityStats", communityStats);
  const updateCommunity = async (email, techCommunity, isJoined) => {
    if (loadingDomains.has(techCommunity) || staleDomains.has(techCommunity)) return;
    if (isJoined && !window.confirm(`Leave ${techCommunity}?`)) return;

    setLoadingDomains((prev) => new Set(prev).add(techCommunity));

    try {
      const response = await axiosInstance.put(
        "/blog/author/control/updateCommunity",
        { email, techcommunity: techCommunity },
      );

      // optimistic update — legacy community array
      if (isJoined) {
        setAuthorCommunity((prev) => prev.filter((c) => c !== techCommunity));
      } else {
        setAuthorCommunity((prev) => [...new Set([...prev, techCommunity])]);
      }

      // optimistic update — new landing page userRole, matched by name
      setcommunityStats((prev) =>
        prev.map((c) =>
          c.name === techCommunity
            ? {
                ...c,
                userRole: isJoined ? null : "member",
                memberCount: c.memberCount + (isJoined ? -1 : 1),
              }
            : c,
        ),
      );

      if (response.status === 201) {
        toast[isJoined ? "info" : "success"](
          isJoined ? "Left" : "Joined",
          isJoined
            ? "You have left the community!"
            : "You have joined the community!",
        );
        // getCommunityStats();
      }
    } catch (err) {
      console.error("Unable to update community membership:", err);
      setStaleDomains((prev) => new Set(prev).add(techCommunity));
      toast.error("Could not confirm membership change", "Refresh the page to check your membership.");
    } finally {
      setLoadingDomains((prev) => {
        const updated = new Set(prev);
        updated.delete(techCommunity);
        return updated;
      });
    }
  };

  const filteredCommunities = useMemo(() => {
    return filterCommunities(communityStats, activeFilter);
  }, [communityStats, activeFilter]);

  const yourCommunities = communityStats.filter((c) => c.userRole !== null);
  const exploreCommunities = communityStats.filter((c) => c.userRole === null);

  // console.log("communityStats", communityStats);
  // console.log("statsLoader", statsLoader);
  // console.log("topContributors", topContributors);
  // console.log("streakData", streakData);

  const containerVariants = {
    hidden: {
      opacity: 0,
    },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
        delayChildren: 0.03,
      },
    },
  };

  const cardVariants = {
    hidden: {
      opacity: 0,
      y: 18,
      scale: 0.96,
    },
    show: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        duration: 0.35,
        ease: [0.22, 1, 0.36, 1],
      },
    },
    exit: {
      opacity: 0,
      y: -12,
      scale: 0.96,
      transition: {
        duration: 0.2,
      },
    },
  };

  const CommunityCard = ({ item }) => {
    const gradient = useMemo(() => {
      const theme = item?.colorTheme;
      return deriveGradient(theme);
    }, [item?.colorTheme]);

    const style = getDomainStyle(item.name);
    // const Icon = style.icon;
    const Icon = item?.icon ? TbIcons[item.icon] : style.icon;
    const isLoading = loadingDomains.has(item.name);
    const isStale = staleDomains.has(item.name);
    const bgColor = gradient?.from ?? style.from;
    const weeklyActivity = [
      item.weeklyPostCount > 0 && `${item.weeklyPostCount} ${item.weeklyPostCount === 1 ? "post" : "posts"}`,
      item.weeklyDiscussionCount > 0 && `${item.weeklyDiscussionCount} ${item.weeklyDiscussionCount === 1 ? "discussion" : "discussions"}`,
      item.weeklyReplyCount > 0 && `${item.weeklyReplyCount} ${item.weeklyReplyCount === 1 ? "reply" : "replies"}`,
    ].filter(Boolean);
    const weeklyActivityCount = (item.weeklyPostCount || 0) + (item.weeklyDiscussionCount || 0) + (item.weeklyReplyCount || 0);

    return (
      <div className="group  relative theme border border-[#1e293b] rounded-xl overflow-hidden flex flex-col hover:border-white/10 transition-all duration-300">
        <div className="absolute right-2 top-2 z-30 flex items-center md:gap-1">
          {item.userRole && (
            <Link
              to={communityPath(item?._id)}
              aria-label={`View ${item.name} community`}
              className="text-[10px] md:text-[11px] md:font-semibold px-2.5 py-1 rounded-full bg-white/25 text-white"
            >
              {item.userRole}
            </Link>
          )}
          <CommunityShareMenu community={item} className="relative" bgClass="" />
        </div>
        <Link
          // to={`/techDomainDetails/${encodeURIComponent(item.name)}`}
          to={communityPath(item?._id)}
          className="flex flex-col"
        >
          {/* ── colored banner header ── */}
          <div
            className="px-4 pt-4 pb-3 flex items-start justify-start gap-3 relative"
            style={{
              // background: `linear-gradient(135deg, ${style.from}, ${style.to})`,
              background: `${item?.colorTheme ? `linear-gradient(135deg, ${gradient?.from}, ${gradient?.to})` : `linear-gradient(135deg, ${style?.from}, ${style?.to})`}`,
            }}
          >

           <div
            className="absolute inset-0 pointer-events-none opacity-[0.28]"
            style={{
              backgroundImage: `
                linear-gradient(
                  rgba(255,255,255,0.32) 1px,
                  transparent 1px
                ),
                linear-gradient(
                  90deg,
                  rgba(255,255,255,0.32) 1px,
                  transparent 1px
                )
              `,
              backgroundSize: "28px 28px",
              maskImage:
                "linear-gradient(to bottom, black 0%, rgba(0,0,0,.85) 65%, transparent 100%)",
              WebkitMaskImage:
                "linear-gradient(to bottom, black 0%, rgba(0,0,0,.85) 65%, transparent 100%)",
            }}
          />
            <div className="w-10 h-10 rounded-lg md:rounded-xl bg-white/20 flex items-center justify-center flex-shrink-0">
              <Icon className="text-white text-lg md:text-xl" />
            </div>
            <div className={`min-w-0 ${item.userRole ? "pr-28" : "pr-10"}`}>
              <h2 className="text-white font-semibold text-base truncate">
                {item?.name}
              </h2>
              <p className="text-white/80 text-[11px]">
                {/* Tech Domain */}
                {item?.tagline ?? "Tech Domain"}
              </p>
            </div>

          </div>

          {/* ── stats + avatar stack ── */}
          <div className="px-4 pt-2 md:pt-4 pb-2 flex flex-col gap-2  md:gap-2.5">
            {item?.description && (
              <span className="text-xs text-gray-200 line-clamp-2 font-normal leading-relaxed">
                {item?.description}
              </span>
            )}

            <div className="md:flex grid gap-2 items-center justify-between">
              <div className="flex  gap-4">
                <span className="flex items-center gap-1 md:text-sm text-xs text-gray-300">
                  <TbUsers className="text-sm md:text-base text-gray-500" />
                  <b className="text-gray-100 text-xs font-semibold">
                    {formatCount(item.memberCount)}
                  </b>
                  members
                </span>
                <span className="flex items-center gap-1 text-xs md:text-sm text-gray-300">
                  <TbFileText className="text-sm md:text-base text-gray-500" />
                  <b className="text-gray-100 text-xs font-semibold">
                    {formatCount(item.postCount)}
                  </b>
                  posts
                </span>

                <span className="flex items-center gap-1 md:text-sm text-xs text-gray-300">
                  <TbIcons.TbMessageCircle className="text-sm md:text-base text-gray-500" />
                  <b className="text-gray-100 text-xs font-semibold">
                    {formatCount(item?.discussionCount)}
                  </b>
                  discussions
                </span>
              </div>

              <div className="flex mt-1 md::mt-0  items-center">
                {item.profiles.slice(0, 4).map((p, i) => (
                  <div key={p.email}>
                    {p.profile ? (
                      <img
                        key={p.email}
                        src={`https://open-access-blog-image.s3.us-east-1.amazonaws.com/${p.profile}`}
                        alt={p.name}
                        style={{
                          marginLeft: i === 0 ? 0 : "-6px",
                        }}
                        className="h-7 min-w-7 object-cover rounded-full border border-teal-600 bg-gray-400"
                      />
                    ) : (
                      <div
                        key={p.email}
                        className="w-7 h-7 rounded-full border-2 border-[#0f172a] flex items-center justify-center text-[9px] font-semibold text-white flex-shrink-0"
                        style={{
                          backgroundColor: avatarColor(p.name),
                          marginLeft: i === 0 ? 0 : "-6px",
                        }}
                      >
                        {initials(p.name)}
                      </div>
                    )}
                  </div>
                ))}
                {item.memberCount > 4 && (
                  <span className="text-[10px] md:text-xs text-gray-500 ml-1.5">
                    +{item.memberCount - 4} more
                  </span>
                )}
              </div>
            </div>
          </div>
        </Link>

        {/* ── footer — trend badge + join/leave button ── */}
        <div className="px-4 pb-4 pt-1 md:pt-2 flex items-center justify-between gap-2">
          {weeklyActivityCount >= 5 ? (
            <span className="flex min-w-0 items-center gap-1 text-[10px] md:text-xs md:text-xs md:px-3 py-2 font-semibold px-2.5 py-1 rounded-full bg-green-500/15 text-emerald-400">
              <TbFlame className="shrink-0" /> <span>{weeklyActivity.join(" · ")} this week</span>
            </span>
          ) : weeklyActivityCount > 0 ? (
            <span className="flex min-w-0 items-center gap-1 text-[10px] md:text-xs md:px-3 py-2  font-semibold px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-400">
              <TbFlame className="shrink-0" /> <span>{weeklyActivity.join(" · ")} this week</span>
            </span>
          ) : (
            <span className="text-[10px] md:text-xs md:px-3 py-2 font-semibold px-2.5 py-1 rounded-full bg-white/5 text-gray-500">
              Quiet this week
            </span>
          )}

          {item.userRole === "coordinator" ? (
            <div
              className="text-xs font-semibold px-3.5 py-1.5 rounded-full"
              style={{ background: `${bgColor}22`, color: bgColor }}
            >
              Coordinating
            </div>
          ) : item.userRole === "member" ? (
            <button
              type="button"
              onClick={() => updateCommunity(email, item.name, true)}
              disabled={isLoading || isStale}
              className="shrink-0 text-xs font-semibold px-3.5 py-1.5 rounded-full border border-white/10 bg-white/5 text-gray-300 disabled:opacity-50"
            >
              {isStale ? "Refresh page" : isLoading ? "Leaving..." : "✓ Joined"}
            </button>
          ) : (
            <>
              {role === "student" ? (
                <button
                  type="button"
                  onClick={() => updateCommunity(email, item.name, false)}
                  disabled={isLoading || isStale}
                  className="shrink-0 text-xs font-semibold px-3.5 py-1.5 rounded-full text-white disabled:opacity-50"
                  style={{ background: bgColor }}
                >
                  {isStale ? "Refresh page" : isLoading ? "Joining..." : "+ Join"}
                </button>
              ) : (
                <div className="text-xs font-semibold px-3.5 py-1.5 border border-neutral-700 rounded-full text-white disabled:opacity-50">
                  {role === "coordinator" ? "Contributor" : "Maintainer"}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    );
  };

  // console.log("topContributors",topContributors)
  // console.log("role", role)

  return (
    <div className="min-h-screen theme text-white flex flex-col">
      <NavBar />
       {/* <span className="text-[9px] md:pt-2 py-2 pb-0 mx-auto xl:text-right px-4 md:px-20 max-w-[1800px] mx-auto w-full animate-pulse font-semibold ">
        Performance tracker feature is under development, feel free to explore the platform.
      </span> */}

      <div className="flex-grow px-4   relative max-w-[1800px] mx-auto w-full pb-20">
        {/* ── Hero header ── */}
        {/* <div className="pt-3  relative pb-0.5 text-center">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-200 leading-none mb-1">
            Tech Communities
          </h1>
          <p className="text-[10px] text-gray-400 max-w-sm md:max-w-xl mx-auto leading-relaxed">
            {role === "student"
              ? "Join a domain, connect with coordinators, and stay at the frontier of technology."
              : "Lead with knowledge - contribute content, collaborate with people, and elevate the ecosystem."}
          </p>
        </div> */}

        {/* ── Sticky filter bar — now a sibling, not nested inside the short hero div ── */}
        <div className="sticky top-0 z-40 -mx-4 md:-mx-12 px-4  mt-2 py-2  mb-2 theme ">
          <div className="flex items-center justify-center gap-2 md:gap-4  flex-wrap">
            {FILTERS.map((f) => {
              const isActive = activeFilter === f.value;
              const Icon = f.icon;
              return (
                <button
                  key={f.value}
                  type="button"
                  onClick={() => setActiveFilter(f.value)}
                  className={`flex items-center gap-1.5 text-xs font-medium md:px-3.5 px-2.5 justify-center py-1 md:py-1.5 rounded-full border transition-colors 
            ${
              isActive
                ? // ? "bg-emerald-500 text-black border-transparent"
                  "bg-white/5 text-white border-white/10 hover:text-gray-200 hover:border-white/2"
                : "bg-white/5 text-gray-400 border-white/10 hover:text-gray-200 hover:border-white/20"
            }
             bg-white/5 text-gray-400 border-white/10 hover:text-gray-200 hover:border-white/20`}
                >
                  {Icon && (
                    <Icon
                      className={`text-sm ${isActive ? f.color : "text-gray-500"}`}
                    />
                  )}
                  {f.label}
                </button>
              );
            })}

            {(role === "admin" || role === "director") && (
              <Link to={"/community/new"}>
                <motion.button
                  initial={{
                    opacity: 0,
                    y: -8,
                    scale: 0.86,
                    filter: "blur(4px)",
                  }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    scale: 1,
                    filter: "blur(0px)",
                  }}
                  whileHover={{
                    y: -1,
                    scale: 1.02,
                  }}
                  whileTap={{
                    scale: 0.96,
                  }}
                  transition={{
                    duration: 1.0,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  disabled={isImpersonating()}
                  className="
                absolute right-16 top-4 z-40
                rounded-lg items-center gap-1.5
                text-xs
                border border-neutral-700
                px-2 py-1
                text-gray-300
                hover:text-gray-200
                
                hover:border-white/30
                hover:bg-emerald-500/5
                hidden xl:flex
                font-semibold
                disabled:text-gray-300/50
                disabled:cursor-not-allowed
              "
              
                >
                  <AiOutlineUsergroupAdd className="text-lg" />
                  Add New Community
                </motion.button>
              </Link>
            )}
          </div>
        </div>

        {/* ── Main layout: communities left, leaderboard + streak right ── */}
        <div className="grid grid-cols-1 md:gird-cols-2 lg:grid-cols-4 gap-6 items-start">
          {/* ── Sidebar ── */}

          <RecentVisit
            parentClass="flex col-span-1 order-1 border-none md:col-span-2 lg:col-span-1 flex-col hidden xl:block gap-3 pt-0 lg:sticky lg:top-16"
            titleClass="md:text-slate-400 text-slate-500   uppercase tracking-widest text-[10px] md:text-[11px]"
            childClass="theme border border-[#1e293b] rounded-xl p-1 mt-2"
          />

          {/* ── Main column ── */}
          {
            <div className="md:col-span-2 order-3 xl:order-2 col-span-1 ">
              {statsLoader ? (
                <div className="grid grid-cols-1   gap-5">
                  <h3 className="md:text-slate-400  text-slate-500   uppercase tracking-widest text-[10px] md:text-[11px] col-span-full font-semibold ">
                    Your Communities
                  </h3>
                  {[...Array(8)].map((_, index) => (
                    <CommunityCardSkeleton key={index} />
                  ))}
                </div>
              ) : activeFilter === "all" ? (
                <>
                  {yourCommunities?.length > 0 && (
                    <div className="">
                      <h3 className="md:text-slate-400 text-slate-500 uppercase tracking-widest text-[10px] md:text-[11px] font-semibold  mb-3">
                        Your Communities
                      </h3>

                      <motion.div
                        // layout
                        variants={containerVariants}
                        initial="hidden"
                        animate="show"
                        className="grid grid-cols-1  gap-5"
                      >
                        {yourCommunities.map((item) => (
                          <motion.div
                            key={item._id}
                            // layout
                            transition={{
                              layout: {
                                duration: 0.35,
                                ease: [0.22, 1, 0.36, 1],
                              },
                            }}
                          >
                            <CommunityCard key={item._id} item={item} />
                          </motion.div>
                        ))}
                      </motion.div>
                    </div>
                  )}

                  {exploreCommunities.length > 0 && (
                    <div className="mt-8">
                      <h3 className="md:text-slate-400 text-slate-500 uppercase tracking-widest text-[10px] md:text-[11px] font-semibold  mb-3">
                        Explore Communities
                      </h3>

                      <motion.div
                        // layout
                        variants={containerVariants}
                        initial="hidden"
                        animate="show"
                        className="grid grid-cols-1  gap-5"
                      >
                        {exploreCommunities.map((item) => (
                          <motion.div
                            key={item._id}
                            // layout
                            transition={{
                              layout: {
                                duration: 0.35,
                                ease: [0.22, 1, 0.36, 1],
                              },
                            }}
                          >
                            <CommunityCard key={item._id} item={item} />
                          </motion.div>
                        ))}
                      </motion.div>
                    </div>
                  )}
                </>
              ) : (
                // <div>
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeFilter}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -12 }}
                    transition={{
                      duration: 0.3,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                  >
                    <h3 className="text-sm font-semibold text-gray-300 mb-3">
                      {FILTERS.find((f) => f.value === activeFilter)?.label}
                      <span className="text-gray-500 font-normal ml-1.5">
                        ({filteredCommunities.length})
                      </span>
                    </h3>

                    {filteredCommunities.length > 0 ? (
                      <motion.div
                        // layout
                        variants={containerVariants}
                        initial="hidden"
                        animate="show"
                        className="grid grid-cols-1  gap-5"
                      >
                        {filteredCommunities.map((item) => (
                          <motion.div
                            key={item._id}
                            // layout
                            transition={{
                              layout: {
                                duration: 0.35,
                                ease: [0.22, 1, 0.36, 1],
                              },
                            }}
                          >
                            <CommunityCard key={item._id} item={item} />
                          </motion.div>
                        ))}
                      </motion.div>
                    ) : (
                      <p className="text-xs text-gray-500">
                        {activeFilter === "trending"
                          ? "No communities have new posts or discussions this week."
                          : "No communities available."}
                      </p>
                    )}
                  </motion.div>
                </AnimatePresence>
              )}
            </div>
          }
          <div className="flex col-span-1 order-2 xl:order-3  md:col-span-2 lg:col-span-2 xl:col-span-1 flex-col gap-3 lg:sticky lg:top-16">
            <PerformanceTracker titleClass="md:text-slate-400 text-slate-500 uppercase tracking-widest text-[10px] md:text-[11px] font-semibold " streakData={streakData} authorId={authorId} streakLoading={streakLoader} showStreak={true}/>
            {/* Top contributors */}
            <h3 className="md:text-slate-400 text-slate-500 uppercase tracking-widest text-[10px] md:text-[11px] font-semibold  md:ml-2 ">
              Overall Leaderboard
            </h3>
            {!topContributorsLoading ? (
              <div className="theme border border-[#1e293b] rounded-xl px-3 py-2.5 md:p-4">
                <div className="flex items-center justify-between mb-2 md:mb-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-gray-200">
                    <TbTrophy className="text-amber-400" />
                    Top contributors
                  </div>

                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="theme outline-none text-gray-200 cursor-pointer text-xs md:text-xs rounded px-1.5 md:px-2 py-1 border border-[#334155]"
                  >
                    <option value="overall">Overall</option>
                    {Object.keys(months).map((key) => (
                      <option key={key} value={key}>
                        {key === "current_month" ? "This Month" : months[key]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col overflow-y-auto overflow-x-hidden scrollbar-hide max-h-52 md:max-h-80 ">
                  {topContributors?.length>0 && topContributors?.map((c, i) => {
                    const rank = i + 1;
                    const isYou = c.email === email;
                    const medalColors = ["#00f01c", "#cd7f32", "#8f9296"];

                    return (
                      <Link
                        to={`/viewProfile/${c.email}`}
                        key={c.email}
                        className={`flex items-center gap-2 py-1.5 px-1 rounded-lg ${
                          isYou ? "bg-emerald-500/10" : ""
                        }`}
                      >
                        {rank <= 3 ? (
                          <div
                            className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                            style={{ background: `${medalColors[rank - 1]}33` }}
                          >
                            <TbCrown
                              className="text-[11px]"
                              style={{ color: medalColors[rank - 1] }}
                            />
                          </div>
                        ) : (
                          <span className="w-5 text-center text-[11px] text-gray-500 font-medium flex-shrink-0">
                            {rank}
                          </span>
                        )}

                        {c.profile ? (
                          <img
                            key={c.email}
                            src={`https://open-access-blog-image.s3.us-east-1.amazonaws.com/${c.profile}`}
                            alt={c.name}
                            className="h-6 w-6 rounded-full border object-cover border-teal-600 theme"
                          />
                        ) : (
                          <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center text-[9px] font-semibold text-gray-200 flex-shrink-0">
                            {initials(c.name)}
                          </div>
                        )}

                        <span
                          className={`text-[11px]  font-medium truncate flex-1 ${
                            isYou ? "text-emerald-400" : "text-gray-200"
                          }`}
                        >
                          {c.name}
                          {isYou && (
                            <span className="ml-1.5 text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-emerald-500 text-black">
                              You
                            </span>
                          )}
                        </span>

                        <BadgeIcons
                          badges={c?.badges}
                          parentClass="static  -space-x-2"
                          shieldClassName="w-4 h-4 md:h-4 md:w-4"
                        />

                        <span
                          className={`text-[11px] whitespace-nowrap ${
                            isYou ? "text-emerald-400" : "text-gray-400"
                          }`}
                        >
                          {/* {c.postsCount} Posts */}
                          {formatCount(c.totalPoints)} pts
                        </span>
                      </Link>
                    );
                  })}

                  {
                    topContributors?.length ==0 && (
                       <div className="flex overflow-y-auto scrollbar-hide h-36 flex-col gap-2">
                        <div className="w-full h-full flex flex-col items-center justify-center">
                          <p className=" text-xs text-emerald-400">
                             No user found!
                          </p>
                        </div>
                      </div>
                    )
                  }
                </div>
              </div>
            ) : (
              <TechCommunityTopContributorsSkeleton />
            )}
            {/* <div className="flex col-span-1 w-full  lg:order-3 order-2 md:col-span-2 lg:col-span-1 flex-col gap-2 lg:sticky lg:top-16">
            <h3 className="text-sm md:ml-2 font-semibold text-gray-300 ">
              Performance Tracker
            </h3>
            <div className="w-full theme border   border-[#1e293b] rounded-2xl p-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-gray-200 mb-2">
                <TbFlame className="text-amber-400" />
                Your streak
              </div>
              <div className="flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-gray-100">
                  {streakSample.currentStreak}
                </span>
                <span className="text-xs text-gray-400">days</span>
              </div>
              <p className="text-[11px] text-gray-500 mt-1">
                Post today to keep it going · Longest:{" "}
                {streakSample.longestStreak} days
              </p>
            </div>
          </div> */}
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}

export default TechCommunityLanding;
