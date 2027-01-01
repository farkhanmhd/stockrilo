import {
  Add01Icon,
  CakeSliceIcon,
  CheckmarkCircle02Icon,
  Coffee01Icon,
  Coffee02Icon,
  MinusSignIcon,
  ReceiptTextIcon,
  TeaIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  AnimatePresence,
  domAnimation,
  LazyMotion,
  m,
  useReducedMotion,
} from "framer-motion";
import type { PropsWithChildren } from "react";
import { createContext, use, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { useDemoCurrency } from "@/components/landing/use-demo-currency";
import { Button } from "@/components/ui/button";
import { useActionFeedback } from "@/hooks/use-action-feedback";

const menu = [
  { id: "americano", price: 18_000, icon: Coffee01Icon },
  { id: "caramelMacchiato", price: 25_000, icon: Coffee02Icon },
  { id: "lycheeTea", price: 17_000, icon: TeaIcon },
  { id: "cookiesCheesecake", price: 20_000, icon: CakeSliceIcon },
] as const;

function Product({ product }: { product: (typeof menu)[number] }) {
  const {
    state: { cart, paid },
    actions: { update: onChange },
    meta: { rupiah },
  } = useRegister();
  const quantity = cart[product.id] ?? 0;
  const formattedPrice = rupiah.format(product.price);
  const { t } = useTranslation();
  const { id, icon } = product;
  const name = t(`components.registerDemo.menu.${id}`);

  const add = useCallback(() => {
    onChange(id, quantity + 1);
  }, [onChange, id, quantity]);

  const remove = useCallback(() => {
    onChange(id, quantity - 1);
  }, [onChange, id, quantity]);

  return (
    <li className="flex items-center gap-1.5 py-3 sm:gap-3 lg:gap-4">
      <HugeiconsIcon
        aria-hidden="true"
        className="text-primary hidden shrink-0 sm:max-md:block lg:block"
        icon={icon}
        size={32}
      />
      <div className="min-w-0 flex-1 wrap-anywhere">
        <h3 className="font-semibold">{name}</h3>
        <p className="text-muted-foreground text-sm">{formattedPrice}</p>
      </div>
      <Button
        aria-label={t("components.registerDemo.remove", { name })}
        className="size-11"
        disabled={paid || quantity === 0}
        onClick={remove}
        size="icon-lg"
        type="button"
        variant="secondary"
      >
        <HugeiconsIcon aria-hidden="true" icon={MinusSignIcon} />
      </Button>
      <span className="min-w-5 text-center">{quantity}</span>
      <Button
        aria-label={t("components.registerDemo.add", { name })}
        className="size-11"
        disabled={paid}
        onClick={add}
        size="icon-lg"
        type="button"
        variant="outline"
      >
        <HugeiconsIcon aria-hidden="true" icon={Add01Icon} />
      </Button>
    </li>
  );
}
function useRegisterState() {
  const notify = useActionFeedback();

  const rupiah = useDemoCurrency();
  const [cart, setCart] = useState<Record<string, number>>({});
  const [paid, setPaid] = useState(false);
  const reduceMotion = useReducedMotion() ?? true;

  const update = useCallback(
    (id: string, quantity: number) => {
      notify(quantity > (cart[id] ?? 0) ? "itemAdded" : "itemRemoved");
      setCart((current) => ({ ...current, [id]: quantity }));
    },
    [cart, notify]
  );

  const checkout = useCallback(() => {
    if (paid) {
      setCart({});
    }

    notify(paid ? "newSale" : "saleComplete");
    setPaid(!paid);
  }, [paid, notify]);

  const items = menu.filter(({ id }) => cart[id] > 0);

  const total = items.reduce((sum, { id, price }) => sum + price * cart[id], 0);

  return {
    state: { cart, paid, items, total },
    actions: { update, checkout },
    meta: { rupiah, reduceMotion },
  };
}

const RegisterContext = createContext<ReturnType<
  typeof useRegisterState
> | null>(null);
function useRegister() {
  const value = use(RegisterContext);
  if (!value) {
    throw new Error("Missing Register provider");
  }
  return value;
}

function Root({ children }: PropsWithChildren) {
  const value = useRegisterState();
  return (
    <RegisterContext value={value}>
      <section
        className="bg-card text-card-foreground shadow-foreground/10 grid overflow-clip rounded-[20px] border tabular-nums shadow-xl md:grid-cols-[1.2fr_1fr] md:rounded-[32px]"
        id="demo"
      >
        {children}
      </section>
    </RegisterContext>
  );
}
function Products() {
  const { t } = useTranslation();
  return (
    <div className="min-w-0 p-4 sm:p-6 lg:p-10 xl:p-12">
      <h2 className="text-2xl font-semibold tracking-tight lg:text-3xl">
        {t("components.registerDemo.title")}
      </h2>
      <p className="text-foreground/75 mt-2 max-w-[48ch] text-pretty">
        {t("components.registerDemo.description")}
      </p>
      <ul className="mt-6 divide-y">
        {menu.map((product) => (
          <Product key={product.id} product={product} />
        ))}
      </ul>
    </div>
  );
}
function Receipt({ children }: PropsWithChildren) {
  const {
    state: { cart, paid, items, total },
    meta: { rupiah, reduceMotion },
  } = useRegister();
  const { t } = useTranslation();
  return (
    <div className="bg-muted flex min-w-0 p-4 sm:p-6 lg:p-10 xl:p-12">
      <div className="bg-card text-card-foreground mx-auto flex min-h-80 w-full min-w-0 flex-col gap-5 rounded-xl p-4 shadow-sm sm:p-6 md:p-4 lg:p-7">
        <div className="flex items-center gap-3 border-b border-dashed pb-4">
          <HugeiconsIcon
            aria-hidden="true"
            className="text-primary"
            icon={paid ? CheckmarkCircle02Icon : ReceiptTextIcon}
          />
          <h3 className="text-xl font-semibold">
            {paid
              ? t("components.registerDemo.saleComplete")
              : t("components.registerDemo.sampleOrder")}
          </h3>
        </div>
        <LazyMotion features={domAnimation}>
          <ul className="relative flex flex-1 flex-col gap-3">
            {items.length === 0 ? (
              <li className="text-muted-foreground my-auto text-center">
                {t("components.registerDemo.emptyOrder")}
              </li>
            ) : null}
            <AnimatePresence initial={false} mode="popLayout">
              {items.map(({ id, price }) => (
                <m.li
                  animate={{ opacity: 1, transform: "translateY(0)" }}
                  className="flex flex-wrap justify-between gap-x-3 gap-y-1"
                  exit={{ opacity: 0 }}
                  initial={{ opacity: 0, transform: "translateY(-6px)" }}
                  key={id}
                  transition={{
                    duration: reduceMotion ? 0 : 0.18,
                    ease: "easeOut",
                  }}
                >
                  <span>
                    {t("components.registerDemo.orderItem", {
                      quantity: cart[id],
                      name: t(`components.registerDemo.menu.${id}`),
                    })}
                  </span>
                  <span>{rupiah.format(price * cart[id])}</span>
                </m.li>
              ))}
            </AnimatePresence>
          </ul>
        </LazyMotion>
        <p
          aria-atomic="true"
          aria-live="polite"
          className="flex justify-between gap-2 border-t border-dashed pt-4 font-bold"
        >
          <span>{t("common.total")}</span>
          <span>{rupiah.format(total)}</span>
        </p>
        {children}
      </div>
    </div>
  );
}
function Checkout() {
  const {
    state: { paid, total },
    actions: { checkout },
  } = useRegister();
  const { t } = useTranslation();
  return (
    <Button
      className="h-12"
      disabled={total === 0}
      onClick={checkout}
      size="lg"
      type="button"
      variant={total === 0 ? "secondary" : "default"}
    >
      {paid
        ? t("components.registerDemo.newSale")
        : t("components.registerDemo.checkout")}
    </Button>
  );
}
export const Register = { Root, Products, Receipt, Checkout };
export function RegisterDemo() {
  return (
    <Register.Root>
      <Register.Products />
      <Register.Receipt>
        <Register.Checkout />
      </Register.Receipt>
    </Register.Root>
  );
}
