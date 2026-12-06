import React from "react";
import { BrowserRouter as Router, Route, Routes } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react"
import { AuthProvider } from "./AuthContext";
import ProtectedRoute from "./ProtectedRoutes";

import Login from "./auth/LoginPage.jsx";
import Register from "./auth/RegisterPage.jsx";
import HomePage from "./Pages/HomePage.jsx";
import AddPost from "./Pages/AddPost.jsx";
import ViewEditPost from "./Pages/ViewEditPost.jsx";
import ProfilePage from "./Pages/ProfilePage.jsx";
import ViewPage from "./Pages/ViewPage.jsx";
import Authors from "./Pages/Authors.jsx";
import ChangePassword from "./auth/ChangePassword.jsx";
import YourPost from "./Pages/YourPost.jsx";
import { GlobalStateProvider } from "./GlobalStateContext.jsx";
import Announcement from "./Pages/Announcement.jsx";
import Control from "./Pages/admin/Control.jsx";
import TechCommunity from "./Pages/TechCommunity.jsx";
import ViewSingleAuthor from "./Pages/ViewSingleAuthor.jsx";
import SingleAuthorPosts from "./Pages/SingleAuthorPosts.jsx";
import BookMarkPage from "./Pages/BookMarkPage.jsx";
import SingleTechDomainDetails from "./Pages/SingleTechDomainDetails.jsx";
import TutorPlaylist from "./Pages/TutorPlaylist.jsx";
import ViewTutorPlaylist from "./Pages/ViewTutorPlaylist.jsx";
import ViewPostPlaylist from "./Pages/ViewPostPlaylist.jsx";
import Workspace from "./Pages/Workspace.jsx";
import YourPlaylist from "./Pages/YourPlaylists.jsx";
import EditTutorPlaylist from "./Pages/EditTutoPlaylist.jsx";
import ScrollToTop from "./components/ScrollTop.jsx";
import Dashboard from "./Pages/admin/Dashboard.jsx";
import SingleDomainPosts from "./components/SingleDomainPosts.jsx";
import ScrollToHash from "./utils/ScrollToHash.jsx";
import TechCommunityLanding from "./Pages/TechCommunityLanding.jsx";
import SingleTechCommunity from "./Pages/SingleTechCommunity.jsx";
import ViewDiscussion from "./Pages/ViewDiscussion.jsx";
import EditCommunity from "./Pages/EditCommunity.jsx";
import CreateDiscussion from "./Pages/CreateDiscussion.jsx";
import CreateCommunity from "./Pages/CreateCommunity.jsx";
import DirectorTenantsPage from "./Pages/director/DirectorTenantsPage.jsx";
import ImpersonationBanner from "./Pages/director/ImpersonationBanner.jsx";
import DirectorTeamPage from "./Pages/director/DirectorTeamPage.jsx";
import EventsBrowsePage from "./Pages/event/EventsBrowsePage.jsx";
import EventDetailPage from "./Pages/event/EventDetailPage.jsx";
import EventsSectionPage from "./Pages/event/EventsSectionPage.jsx";
import { USE_MOCK } from "./api/eventsApi";
import ManageEventCreatePage from "./Pages/event/ManageEventCreatePage.jsx";
import ManageEventEditPage from "./Pages/event/ManageEventEditPage.jsx";
function App() {
  // Updated route definitions
const DIRECTOR_ROLES = ["super_director", "director", "readonly_director"];

  return (
    // <AuthProvider>
    //   <GlobalStateProvider>
    //     <Router>
    //       <ScrollToTop/>
    //       <Analytics/>

    //       <Routes>
    //         {/* Public Routes for Login & Register */}
    //         <Route path="/" element={<Login />} />
    //         <Route path="/changePassword" element={<ChangePassword />} />
    //         <Route path="/register" element={<Register />} />
           

    //         {/* Protected Route */}
    //         <Route
    //           path="/home"
    //           element={<ProtectedRoute element={<HomePage />} />}
    //         />
    //         <Route
    //           path="/addPost"
    //           element={<ProtectedRoute element={<AddPost />} />}
    //         />

    //         <Route
    //           path="/EditPost/:PostId"
    //           element={<ProtectedRoute element={<ViewEditPost />} />}
    //         />

    //         <Route
    //           path="/viewProfile/:email"
    //           element={<ProtectedRoute element={<ViewSingleAuthor />} />}
    //         />

    //         <Route
    //           path="/viewpage/:email/:id"
    //           element={<ProtectedRoute element={<ViewPage />} />}
    //         />

    //         <Route
    //           path="/viewpage/playlist/:email/:id"
    //           element={<ProtectedRoute element={<ViewPostPlaylist />} />}
    //         />

    //         <Route
    //           path="/viewplaylist/:playlistId"
    //           element={<ProtectedRoute element={<ViewTutorPlaylist />} />}
    //         />

    //         <Route
    //           path="/profile"
    //           element={<ProtectedRoute element={<ProfilePage />} />}
    //         />
    //         <Route
    //           path="/authors"
    //           element={<ProtectedRoute element={<Authors />} />}
    //         />

    //         <Route
    //           path="/techDomainDetails/:category"
    //           element={<ProtectedRoute element={<SingleTechDomainDetails />} />}
    //         />

           

    //         <Route
    //           path="/yourposts"
    //           element={<ProtectedRoute element={<YourPost />} />}
    //         />

    //         <Route
    //           path="/addTutorPlaylist"
    //           element={<ProtectedRoute element={<TutorPlaylist />} />}
    //         />

    //         <Route
    //           path="/yourTutorPlaylists"
    //           element={<ProtectedRoute element={<YourPlaylist />} />}
    //         />

    //         <Route
    //           path="/editPlaylist/:id"
    //           element={<ProtectedRoute element={<EditTutorPlaylist />} />}
    //         />

    //         <Route
    //           path="/workspace"
    //           element={<ProtectedRoute element={<Workspace />} />}
    //         />

    //         <Route
    //           path="/singleAuthorPosts/:email"
    //           element={<ProtectedRoute element={<SingleAuthorPosts />} />}
    //         />

    //         <Route
    //           // path="/bookMarkPage/:email"
    //           path="/bookMarkPage"
    //           element={<ProtectedRoute element={<BookMarkPage />} />}
    //         />

    //         <Route
    //           path="/announcement"
    //           element={<ProtectedRoute element={<Announcement />} />}
    //         />

            

    //         <Route
    //           path="/control"
    //           element={<ProtectedRoute element={<Control />} requiredRole="admin" />}
    //         />

    //         <Route
    //           path="/dashboard"
    //           element={<ProtectedRoute element={<Dashboard />} requiredRole="admin" />}
    //         />

    //         <Route
    //           path="/community"
    //           element={<ProtectedRoute element={<TechCommunity />} />}
    //         />
    //       </Routes>
          
    //     </Router>
    //   </GlobalStateProvider>
    // </AuthProvider>

    <GlobalStateProvider>
  <AuthProvider>
    <Router>
            <ScrollToTop/>
            <Analytics/>

             <ScrollToHash />
             <ImpersonationBanner />
            <Routes>
              {/* Public Routes for Login & Register */}
              <Route path="/" element={<Login />} />
              <Route path="/changePassword" element={<ChangePassword />} />
              <Route path="/register" element={<Register />} />
            

              {/* Protected Route */}
              <Route
                path="/home"
                element={<ProtectedRoute element={<HomePage />} />}
              />
              <Route
                path="/addPost"
                element={<ProtectedRoute element={<AddPost />} />}
              />

              <Route
                path="/EditPost/:PostId"
                element={<ProtectedRoute element={<ViewEditPost />} />}
              />

              <Route
                path="/viewProfile/:email"
                element={<ProtectedRoute element={<ViewSingleAuthor />} />}
              />

              <Route
                path="/viewpage/:email/:id"
                element={<ProtectedRoute element={<ViewPage />} />}
              />

              <Route
                path="/viewpage/playlist/:email/:id"
                element={<ProtectedRoute element={<ViewPostPlaylist />} />}
              />

              <Route
                path="/viewplaylist/:playlistId"
                element={<ProtectedRoute element={<ViewTutorPlaylist />} />}
              />

              <Route
                path="/profile"
                element={<ProtectedRoute element={<ProfilePage />} />}
              />
              <Route
                path="/authors"
                element={<ProtectedRoute element={<Authors />} />}
              />

              <Route
                // path="/techDomainDetails/:category"
                path="/techCommunityDetails/:communityId"
                // element={<ProtectedRoute element={<SingleTechDomainDetails />} />}
                element={<ProtectedRoute element={<SingleTechCommunity />} />}
              />

              <Route
                path="/techCommunityDetails/:communityId/edit"
                element={<ProtectedRoute element={<EditCommunity />} />}
              />

              

              <Route
                path="/techCommunityDetails/:communityId/discussions/new"
                element={<ProtectedRoute element={<CreateDiscussion />} />}
              />

              <Route
                path="/discussion/:communityId/:discussionId"
                element={<ProtectedRoute element={<ViewDiscussion />} />}
              />
              <Route
                path="/discussion/:communityId/:discussionId/edit"
                element={<ProtectedRoute element={<CreateDiscussion />} />}
              />

              
              <Route path="/events" element={<EventsBrowsePage />} />
              <Route path="/events/:eventId" element={<EventDetailPage />} />
              <Route path="/events/my" element={<EventsSectionPage title="Registered events" />} />
              <Route path="/events/my/teams" element={<EventsSectionPage title="My teams" />} />
              <Route path="/events/my/invites" element={<EventsSectionPage title="Invitations" />} />
              <Route path="/events/my/past" element={<EventsSectionPage title="Past events" />} />
              <Route path="/events/judging" element={<EventsSectionPage title="Judging queue" />} />
              <Route path="/events/results" element={<EventsSectionPage title="Results" />} />
              {USE_MOCK ? (
                <Route
                  path="/manage/events/*"
                  element={
                    <EventsSectionPage
                      title="Not available"
                      description="Create and edit events are unavailable while event data is mocked."
                    />
                  }
                />
              ) : (
                <>
                  <Route path="/manage/events/new" element={<ManageEventCreatePage />} />
                  <Route path="/manage/events/:eventId/edit" element={<ManageEventEditPage />} />
                </>
              )}
              <Route path="/manage/events" element={<EventsSectionPage title="Manage events" />} />
              <Route path="/manage/partners" element={<EventsSectionPage title="Partners" />} />

            

              <Route
                path="/yourposts"
                element={<ProtectedRoute element={<YourPost />} />}
              />

              <Route
                path="/addTutorPlaylist"
                element={<ProtectedRoute element={<TutorPlaylist />} />}
              />

              <Route
                path="/yourTutorPlaylists"
                element={<ProtectedRoute element={<YourPlaylist />} />}
              />

             

              <Route
                path="/editPlaylist/:id"
                element={<ProtectedRoute element={<EditTutorPlaylist />} />}
              />

              <Route
                path="/workspace"
                element={<ProtectedRoute element={<Workspace />} />}
              />

              <Route
                path="/singleAuthorPosts/:email"
                element={<ProtectedRoute element={<SingleAuthorPosts />} />}
              />

              <Route
                // path="/bookMarkPage/:email"
                path="/bookMarkPage"
                element={<ProtectedRoute element={<BookMarkPage />} />}
              />

              <Route
                path="/announcement"
                element={<ProtectedRoute element={<Announcement />} />}
              />

              

              <Route
                path="/control"
                element={<ProtectedRoute element={<Control />} requiredRole="admin" />}
              />

              <Route
                path="/dashboard"
                element={<ProtectedRoute element={<Dashboard />} requiredRole="admin" />}
              />

              <Route
                path="/community"
                // element={<ProtectedRoute element={<TechCommunity />} />}
                element={<ProtectedRoute element={<TechCommunityLanding />} />}
              />

              <Route
                path="/community/new"
                // element={<ProtectedRoute element={<TechCommunity />} />}
                element={<ProtectedRoute element={<CreateCommunity />} />}
              />
              
              <Route
                path="/director"
                element={
                  <ProtectedRoute
                    element={<DirectorTenantsPage />}
                    requiredRole={DIRECTOR_ROLES}
                  />
                }
              />

              <Route
                path="/director/team"
                element={
                  <ProtectedRoute
                    element={<DirectorTeamPage />}
                    requiredRole={["super_director"]}  // team management — super only
                  />
                }
              />

            </Routes>
            
    </Router>
  </AuthProvider>
</GlobalStateProvider>
  );
}

export default App;

