import type { ComponentProps } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, type UseFormRegisterReturn } from 'react-hook-form';
import { CheckoutFormSchema, type CheckoutForm as CheckoutFormValues } from '@/entities/order';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { completeCheckout } from '../model/complete';

type FieldProps = Omit<ComponentProps<typeof Input>, 'id'> & {
  label: string;
  error?: string;
  registration: UseFormRegisterReturn;
};

function Field({ label, error, registration, className, ...inputProps }: FieldProps) {
  const id = `checkout-${registration.name}`;

  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-1.5">
        {label}
      </Label>
      <Input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        {...inputProps}
        {...registration}
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function CheckoutForm({ onCompleted }: { onCompleted: () => void }) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CheckoutFormValues>({
    resolver: zodResolver(CheckoutFormSchema),
    defaultValues: {
      name: '',
      email: '',
      address: '',
      city: '',
      postalCode: '',
      cardNumber: '',
      cardExpiry: '',
      cardCvc: '',
    },
  });

  const onSubmit = () => {
    completeCheckout('standard');
    onCompleted();
  };

  return (
    <form noValidate onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-6">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">Datos de envío</legend>
        <Field
          label="Nombre"
          autoComplete="name"
          error={errors.name?.message}
          registration={register('name')}
        />
        <Field
          label="Email"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          registration={register('email')}
        />
        <Field
          label="Dirección"
          autoComplete="street-address"
          className="sm:col-span-2"
          error={errors.address?.message}
          registration={register('address')}
        />
        <Field
          label="Ciudad"
          autoComplete="address-level2"
          error={errors.city?.message}
          registration={register('city')}
        />
        <Field
          label="Código postal"
          autoComplete="postal-code"
          error={errors.postalCode?.message}
          registration={register('postalCode')}
        />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-3 text-lg font-semibold">Datos de pago</legend>
        <Field
          label="Número de tarjeta"
          inputMode="numeric"
          autoComplete="cc-number"
          placeholder="4242 4242 4242 4242"
          className="sm:col-span-2"
          error={errors.cardNumber?.message}
          registration={register('cardNumber')}
        />
        <Field
          label="Caducidad"
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder="MM/AA"
          error={errors.cardExpiry?.message}
          registration={register('cardExpiry')}
        />
        <Field
          label="CVC"
          inputMode="numeric"
          autoComplete="cc-csc"
          placeholder="123"
          error={errors.cardCvc?.message}
          registration={register('cardCvc')}
        />
      </fieldset>

      <Button type="submit" size="lg" disabled={isSubmitting}>
        Confirmar compra
      </Button>
      <p className="text-xs text-muted-foreground">
        Tienda de demostración: no se realiza ningún cargo ni se envía ningún dato.
      </p>
    </form>
  );
}
