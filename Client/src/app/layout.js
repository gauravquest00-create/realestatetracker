import './globals.css';
import { AuthProvider } from '../contexts/AuthContext';
import { ToastProvider } from '../contexts/ToastContext';
import { ThemeProvider } from '../contexts/ThemeContext';
import ToastContainer from '../components/common/ToastContainer';

export const metadata = {
  title: 'Real Estate Tracker — Personal Real Estate CRM',
  description: 'Plan Smart. Track Everything. Never Miss a Follow-up. Close More Deals.',
  manifest: '/manifest.json',
  icons: { icon: '/icons/favicon.png', apple: '/icons/icon-192.png' },
};

export const viewport = {
  themeColor: '#0F1D3A',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <ThemeProvider>
          <ToastProvider>
            <AuthProvider>
              {children}
              <ToastContainer />
            </AuthProvider>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
