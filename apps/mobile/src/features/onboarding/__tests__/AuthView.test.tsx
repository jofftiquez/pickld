import { fireEvent, render, screen } from '@testing-library/react-native';

import { AuthView, type AuthViewProps } from '../AuthView';

const insets = { top: 0, bottom: 0, left: 0, right: 0 };

function setup(props: Partial<AuthViewProps>) {
  const onSubmitEmail = jest.fn();
  const all: AuthViewProps = {
    mode: 'signUp',
    insets,
    email: '',
    onChangeEmail: jest.fn(),
    busy: false,
    error: null,
    onBack: jest.fn(),
    onApple: jest.fn(),
    onSubmitEmail,
    onSwitchMode: jest.fn(),
    onLegal: jest.fn(),
    ...props,
  };
  return { onSubmitEmail, render: () => render(<AuthView {...all} />) };
}

describe('AuthView email field (M5-01: at large text Continue can sit under the keyboard)', () => {
  it('sends from the keyboard’s return key, without autocorrecting the address', async () => {
    const view = setup({ email: 'dale@pickld.test' });
    await view.render();
    const field = screen.getByTestId('auth-email');
    expect(field.props.autoCorrect).toBe(false);
    expect(field.props.returnKeyType).toBe('send');
    await fireEvent(field, 'submitEditing');
    expect(view.onSubmitEmail).toHaveBeenCalledTimes(1);
  });

  it('does nothing on return with an empty address or while a sign-in is in flight', async () => {
    const empty = setup({ email: '  ' });
    await empty.render();
    await fireEvent(screen.getByTestId('auth-email'), 'submitEditing');
    expect(empty.onSubmitEmail).not.toHaveBeenCalled();
    await screen.unmount();

    const busy = setup({ email: 'dale@pickld.test', busy: true });
    await busy.render();
    await fireEvent(screen.getByTestId('auth-email'), 'submitEditing');
    expect(busy.onSubmitEmail).not.toHaveBeenCalled();
  });
});

describe('AuthView password sign-in (the App Review account)', () => {
  it('stays on the emailed code until the toggle is used, and Sign up never offers it', async () => {
    const onTogglePassword = jest.fn();
    await setup({ mode: 'signIn', onTogglePassword }).render();
    expect(screen.queryByTestId('auth-password')).toBeNull();
    await fireEvent.press(screen.getByTestId('auth-password-toggle'));
    expect(onTogglePassword).toHaveBeenCalledTimes(1);
    await screen.unmount();

    await setup({ mode: 'signUp', onTogglePassword, password: 'pw' }).render();
    expect(screen.queryByTestId('auth-password-toggle')).toBeNull();
    expect(screen.queryByTestId('auth-password')).toBeNull();
  });

  it('needs a password before it submits, and submits from the password field, not the email field', async () => {
    const empty = setup({ mode: 'signIn', email: 'review@pickld.me', password: '', onTogglePassword: jest.fn() });
    await empty.render();
    const field = screen.getByTestId('auth-password');
    expect(field.props.secureTextEntry).toBe(true);
    await fireEvent(field, 'submitEditing');
    expect(empty.onSubmitEmail).not.toHaveBeenCalled();
    await screen.unmount();

    const typed = setup({ mode: 'signIn', email: 'review@pickld.me', password: 'pw', onTogglePassword: jest.fn() });
    await typed.render();
    await fireEvent(screen.getByTestId('auth-email'), 'submitEditing');
    expect(typed.onSubmitEmail).not.toHaveBeenCalled();
    await fireEvent(screen.getByTestId('auth-password'), 'submitEditing');
    expect(typed.onSubmitEmail).toHaveBeenCalledTimes(1);
  });
});
