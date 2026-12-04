import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { RequireAuth } from "@/components/auth/RequireAuth";
import type { Permission } from "@/lib/permissions";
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
import MarksReview from "./pages/MarksReview";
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

/** Routes use the same permissions as navigation; RLS remains authoritative. */
const guard = (element: React.ReactNode, permission?: Permission | Permission[]) => (
  <RequireAuth permission={permission}>{element}</RequireAuth>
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

              <Route path="/dashboard" element={guard(<Dashboard />, 'dashboard.view')} />
              <Route path="/students" element={guard(<Students />, 'students.view')} />
              <Route path="/classes" element={guard(<Classes />, 'classes.view')} />
              <Route path="/parents" element={guard(<Parents />, 'students.manage')} />
              <Route path="/scores" element={guard(<Scores />, 'scores.behavior.view')} />
              <Route path="/reports" element={guard(<Reports />, 'reports.behavior.view')} />
              <Route path="/subjects" element={guard(<Subjects />, 'subjects.view')} />
              <Route path="/marks" element={guard(<Marks />, 'marks.enter')} />
              <Route path="/marks-review" element={guard(<MarksReview />, 'marks.review')} />
              <Route path="/attendance" element={guard(<Attendance />, 'attendance.view')} />
              <Route path="/academic-reports" element={guard(<AcademicReports />, 'reports.academic.view')} />
              <Route path="/courses" element={guard(<Courses />, 'courses.view')} />
              <Route path="/materials" element={guard(<Materials />, 'materials.view')} />
              <Route path="/assignments" element={guard(<Assignments />, 'assignments.view')} />
              <Route path="/quizzes" element={guard(<Quizzes />, 'quizzes.view')} />

              <Route path="/stock" element={guard(<Stock />, 'stock.manage')} />
              <Route path="/stock-dashboard" element={guard(<StockDashboard />, 'stock.view')} />
              <Route path="/stock/in" element={guard(<StockIn />, 'stock.manage')} />
              <Route path="/stock/out" element={guard(<StockOut />, 'stock.manage')} />
              <Route path="/stock/batches" element={guard(<StockBatches />, 'stock.view')} />
              <Route path="/stock/expiry" element={guard(<StockExpiry />, 'stock.view')} />
              <Route path="/stock/alerts" element={guard(<StockAlerts />, 'stock.view')} />
              <Route path="/stock/movements" element={guard(<StockMovements />, 'stock.view')} />
              <Route path="/stock/reports" element={guard(<StockReports />, 'stock.reports')} />
              <Route path="/stock/valuation" element={guard(<StockValuation />, 'stock.reports')} />

              <Route path="/discipline" element={guard(<Discipline />, 'discipline.view')} />
              <Route path="/enrollment" element={guard(<EnrollmentPage />, 'enrollment.view')} />
              <Route path="/certificates" element={guard(<Certificates />, ['certificates.request', 'certificates.view', 'certificates.approve'])} />
              <Route path="/notifications" element={guard(<Notifications />, 'notifications.view')} />
              <Route path="/users" element={guard(<Users />, 'users.view')} />
              <Route path="/settings" element={guard(<Settings />, 'profile.view')} />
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
