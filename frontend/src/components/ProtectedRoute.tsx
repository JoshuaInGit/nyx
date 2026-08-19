import { Navigate, useLocation } from 'react-router-dom';

type Props = {
  children: React.ReactNode;
};

function ProtectedRoute({ children }: Props) {
  const location = useLocation();
  const token = localStorage.getItem('accessToken');

  console.log(
    'PROTECTED ROUTE:',
    location.pathname,
    'HAS TOKEN:',
    !!token,
  );

  if (!token) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default ProtectedRoute;