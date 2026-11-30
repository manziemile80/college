import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { RequireAuth } from "@/components/auth/RequireAuth";
import Index from "./pages/Index";
import Login from "./pages/Login";
import CheckMarks from "./pages/CheckMarks";
import Signup from "./pages/Signup";
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import Classes from "./pages/Classes";
import Parents from "./pages/Parents";
import Scores from "./pages/Scores";
import Reports from "./pages/Reports";
import Users from "./pages/Users";
import Settings from "./pages/Settings";
import NotFound from "./pages/NotFound";
import Subjects from "./pages/Subjects";
import Marks from "./pages/Marks";
import Attendance from "./pages/Attendance";
import AcademicReports from "./pages/AcademicReports";
import Courses from "./pages/Courses";
import Materials from "./pages/Materials";
import Assignments from "./pages/Assignments";
import Quizzes from "./pages/Quizzes";
import Stock from "./pages/Stock";
import StockDashboard from "./pages/StockDashboard";
import StockIn from "./pages/stock/StockIn";
import StockOut from "./pages/stock/StockOut";
import StockBatches from "./pages/stock/StockBatches";
import StockExpiry from "./pages/stock/StockExpiry";
import StockAlerts from "./pages/stock/StockAlerts";
import StockMovements from "./pages/stock/StockMovements";
import StockReports from "./pages/stock/StockReports";
import StockValuation from "./pages/stock/StockValuation";
import Discipline from "./pages/Discipline";
import EnrollmentPage from "./pages/Enrollment";
import Certificates from "./pages/Certificates";
import Notifications from "./pages/Notifications";

const queryClient = new QueryClient();

/** Protected routes only require a signed-in user. */
const guard = (element: React.ReactNode) => (
  <RequireAuth>{element}</RequireAuth>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <AuthProvider>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/check-marks" element={<CheckMarks />} />

              <Route path="/dashboard" element={guard(<Dashboard />)} />
              <Route path="/students" element={guard(<Students />)} />
              <Route path="/classes" element={guard(<Classes />)} />
              <Route path="/parents" element={guard(<Parents />)} />
              <Route path="/scores" element={guard(<Scores />)} />
              <Route path="/reports" element={guard(<Reports />)} />
              <Route path="/subjects" element={guard(<Subjects />)} />
              <Route path="/marks" element={guard(<Marks />)} />
              <Route path="/attendance" element={guard(<Attendance />)} />
              <Route path="/academic-reports" element={guard(<AcademicReports />)} />
              <Route path="/courses" element={guard(<Courses />)} />
              <Route path="/materials" element={guard(<Materials />)} />
              <Route path="/assignments" element={guard(<Assignments />)} />
              <Route path="/quizzes" element={guard(<Quizzes />)} />

              <Route path="/stock" element={guard(<Stock />)} />
              <Route path="/stock-dashboard" element={guard(<StockDashboard />)} />
              <Route path="/stock/in" element={guard(<StockIn />)} />
              <Route path="/stock/out" element={guard(<StockOut />)} />
              <Route path="/stock/batches" element={guard(<StockBatches />)} />
              <Route path="/stock/expiry" element={guard(<StockExpiry />)} />
              <Route path="/stock/alerts" element={guard(<StockAlerts />)} />
              <Route path="/stock/movements" element={guard(<StockMovements />)} />
              <Route path="/stock/reports" element={guard(<StockReports />)} />
              <Route path="/stock/valuation" element={guard(<StockValuation />)} />

              <Route path="/discipline" element={guard(<Discipline />)} />
              <Route path="/enrollment" element={guard(<EnrollmentPage />)} />
              <Route path="/certificates" element={guard(<Certificates />)} />
              <Route path="/notifications" element={guard(<Notifications />)} />
              <Route path="/users" element={guard(<Users />)} />
              <Route path="/settings" element={guard(<Settings />)} />
              {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </AuthProvider>
        </BrowserRouter>
      </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
