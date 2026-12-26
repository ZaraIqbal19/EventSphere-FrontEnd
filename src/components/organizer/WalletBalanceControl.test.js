import { fireEvent, render, screen } from '@testing-library/react';
import WalletBalanceControl from './WalletBalanceControl';
import { organizerOperationsApi } from '../../api/organizerOperationsApi';

jest.mock('../../api/organizerOperationsApi', () => ({
  organizerOperationsApi: { updateWalletBalance: jest.fn() }
}));

test('blocks a deduction that would make the wallet balance negative', () => {
  render(
    <WalletBalanceControl
      userId="user-1"
      walletBalance={100}
      onUpdated={jest.fn()}
      notify={jest.fn()}
    />
  );

  fireEvent.change(screen.getByLabelText('Adjustment amount (PKR)'), { target: { value: '150' } });
  fireEvent.change(screen.getByLabelText('Action'), { target: { value: 'subtract' } });

  expect(screen.getByRole('alert')).toHaveTextContent('Adjustment cannot make the wallet balance negative.');
  expect(screen.getByRole('button', { name: 'Deduct funds' })).toBeDisabled();
  expect(organizerOperationsApi.updateWalletBalance).not.toHaveBeenCalled();
});
