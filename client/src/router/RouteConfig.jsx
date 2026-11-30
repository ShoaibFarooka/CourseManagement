import Login from "../pages/common/Login/Login";
import Courses from '../pages/admin/Courses/Courses';
import Questions from '../pages/admin/Questions/Questions';
import NotFound from '../pages/common/NotFound/NotFound';
import Signup from "../pages/common/Signup/Signup";
import Home from '../pages/common/Home/Home';
import ForgetPassword from "../pages/User/ForgetPassword/ForgetPassword";
import ResetPassword from "../pages/User/ResetPassword/ResetPassword";
import AboutUs from "../pages/common/AboutUs/AboutUs";
import ContactUs from "../pages/common/ContactUs/ContactUs";
import UserCourses from "../pages/common/Courses/Courses";
import PrivacyPolicy from "../pages/common/PrivacyPolicy/PrivacyPolicy";
import Requests from "../pages/admin/Requests/Requests";
import Profile from "../pages/User/Profile/Profile";
import OtpVerification from "../pages/User/OtpVerification/OtpVerification";
import InvalidLink from "../pages/common/InvalidLink/InvalidLink";
import CoursesLayout from "../pages/User/CoursesLayout/CoursesLayout";
import Dashboard from "../pages/User/Dashboard/Dashboard";
import UnitExams from "../pages/User/UnitExams/UnitExams";
import PracticeExams from "../pages/User/PracticeExams/PracticeExams";
import PackageExams from '../pages/User/PackageExams/PackageExams';
import Planner from '../pages/User/Planner/Planner';
import Quiz from "../pages/User/Quiz/Quiz";
import ProgressReport from "../pages/User/ProgressReport/ProgressReport";
import Payment from '../pages/admin/Payment/Payment';
import Users from '../pages/admin/Users/Users';
import Emails from '../pages/admin/Emails/Emails';
import Guide from "../pages/common/Guide/Guide";
import { Navigate } from "react-router-dom";

const routes = [
    //Admin
    { path: "/admin/Courses", element: <Courses />, protected: true, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/admin/questions", element: <Questions />, protected: true, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/admin/requests", element: <Requests />, protected: true, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/admin/payments", element: <Payment />, protected: true, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/admin/users", element: <Users />, protected: true, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/admin/emails", element: <Emails />, protected: true, authRedirect: false, showHeader: true, showFooter: true },

    //User
    { path: "/forgot-password", element: <ForgetPassword />, protected: false, authRedirect: true, showHeader: true, showFooter: true },
    { path: "/reset-password", element: <ResetPassword />, protected: false, authRedirect: true, showHeader: true, showFooter: true },
    { path: "/otp-verification", element: <OtpVerification />, protected: false, authRedirect: true, showHeader: true, showFooter: true },
    { path: "/profile", element: <Profile />, protected: true, authRedirect: false, showHeader: true, showFooter: true },
    {
        path: "/dashboard",
        element: <CoursesLayout />,
        protected: true,
        authRedirect: false,
        showHeader: true,
        showFooter: true,
        children: [
            { index: true, element: <Navigate to="dashboard" replace /> },
            { path: "dashboard", element: <Dashboard /> },
            { path: "unit-exams", element: <UnitExams /> },
            { path: "practice-exams", element: <PracticeExams /> },
            { path: "package-exams", element: <PackageExams /> },
            { path: "planner", element: <Planner /> },
        ]
    },
    { path: "/quiz", element: <Quiz />, protected: true, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/progress-report", element: <ProgressReport />, protected: true, authRedirect: false, showHeader: true, showFooter: true },


    //common
    { path: "/", element: <Home />, protected: false, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/courses/:exam", element: <UserCourses />, protected: false, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/About-Us", element: <AboutUs />, protected: false, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/Contact-Us", element: <ContactUs />, protected: false, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/Privacy-Policy", element: <PrivacyPolicy />, protected: false, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/login", element: <Login />, protected: false, authRedirect: true, showHeader: true, showFooter: true },
    { path: "/signup", element: <Signup />, protected: false, authRedirect: true, showHeader: true, showFooter: true },
    { path: "/guide", element: <Guide />, protected: false, authRedirect: false, showHeader: true, showFooter: true },
    { path: "/invalid-link", element: <InvalidLink />, protected: false, showHeader: true, showFooter: true },
    { path: "*", element: <NotFound />, protected: false, authRedirect: false, showHeader: false, showFooter: false },
];

export default routes;