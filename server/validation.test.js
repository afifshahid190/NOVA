// Unit tests for server/validation.js (Lab 4, part 2: unit testing)
// Run: npm test      Coverage: npm run coverage
const { registerSchema, loginSchema, feedbackSchema, productSchema } = require('./validation');

describe('registerSchema', () => {
  const valid = { name: 'Анна', email: 'anna@example.com', password: 'secret123', confirm_password: 'secret123' };

  test('accepts valid registration data', () => {
    expect(registerSchema.safeParse(valid).success).toBe(true);
  });
  test('sets phone to empty string when not given', () => {
    expect(registerSchema.parse(valid).phone).toBe('');
  });
  test('rejects email without @', () => {
    expect(registerSchema.safeParse({ ...valid, email: 'anna.example.com' }).success).toBe(false);
  });
  test('rejects password shorter than 8 characters', () => {
    expect(registerSchema.safeParse({ ...valid, password: '123', confirm_password: '123' }).success).toBe(false);
  });
  test('rejects passwords that do not match', () => {
    const r = registerSchema.safeParse({ ...valid, confirm_password: 'other1234' });
    expect(r.success).toBe(false);
    expect(r.error.issues[0].message).toBe('Пароли не совпадают');
  });
  test('rejects name shorter than 2 characters', () => {
    expect(registerSchema.safeParse({ ...valid, name: 'A' }).success).toBe(false);
  });
  test('trims spaces around the name', () => {
    expect(registerSchema.parse({ ...valid, name: '  Анна  ' }).name).toBe('Анна');
  });
});

describe('loginSchema', () => {
  test('accepts valid login', () => {
    expect(loginSchema.safeParse({ email: 'anna@example.com', password: 'secret123' }).success).toBe(true);
  });
  test('rejects empty email', () => {
    expect(loginSchema.safeParse({ email: '', password: 'secret123' }).success).toBe(false);
  });
  test('rejects NoSQL injection object instead of a string', () => {
    expect(loginSchema.safeParse({ email: { $ne: null }, password: { $ne: null } }).success).toBe(false);
  });
});

describe('feedbackSchema', () => {
  test('accepts valid feedback and converts rating to a number', () => {
    const r = feedbackSchema.parse({ subject: 'Доставка', message: 'Всё пришло вовремя, спасибо!', rating: '5' });
    expect(r.rating).toBe(5);
  });
  test('rejects message shorter than 10 characters', () => {
    expect(feedbackSchema.safeParse({ subject: 'Тема', message: 'Коротко' }).success).toBe(false);
  });
  test('rejects rating above 5', () => {
    expect(feedbackSchema.safeParse({ subject: 'Тема', message: 'Нормальное сообщение', rating: 6 }).success).toBe(false);
  });
});

describe('productSchema', () => {
  const valid = { name: 'Пальто Urban', alias: 'coat', price: '12900', category: 'women' };

  test('accepts valid product and converts price to a number', () => {
    const r = productSchema.parse(valid);
    expect(r.price).toBe(12900);
    expect(r.image).toBe('images/coat.jpg');
  });
  test('rejects negative price', () => {
    expect(productSchema.safeParse({ ...valid, price: -1 }).success).toBe(false);
  });
  test('rejects unknown category', () => {
    expect(productSchema.safeParse({ ...valid, category: 'kids' }).success).toBe(false);
  });
});
