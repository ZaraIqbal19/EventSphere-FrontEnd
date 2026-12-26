import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import RegisterPage from './RegisterPage';

jest.mock('../../context/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('./AuthLayout', () => ({
  __esModule: true,
  default: ({ children }) => children
}));

const renderRegisterPage = () => render(
  <MemoryRouter initialEntries={['/register?role=exhibitor']}>
    <Routes>
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-otp" element={<h1>Verify your email</h1>} />
    </Routes>
  </MemoryRouter>
);

test('does not show an account type selector regardless of the role query', () => {
  useAuth.mockReturnValue({ register: jest.fn(), loading: false });
  renderRegisterPage();

  expect(screen.queryByLabelText('Account type')).not.toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.getByText(/discover experiences worth sharing/i)).toBeInTheDocument();
});

test('registers an attendee through the auth API and continues to email verification', async () => {
  const register = jest.fn().mockResolvedValue({});
  useAuth.mockReturnValue({ register, loading: false });
  renderRegisterPage();

  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Taylor Morgan' } });
  fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'taylor@example.com' } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Experiences123' } });
  fireEvent.click(screen.getByRole('checkbox', { name: /i agree to the terms/i }));
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByRole('heading', { name: 'Verify your email' })).toBeInTheDocument();
  expect(register).toHaveBeenCalledWith(expect.objectContaining({
    name: 'Taylor Morgan',
    email: 'taylor@example.com',
    password: 'Experiences123',
    role: 'attendee',
    termsAccepted: true
  }));
});
