class Customer {
  constructor({ id, tier, billingEmail, taxId }) {
    this.id = id;
    this.tier = tier;
    this.billingEmail = billingEmail;
    this.taxId = taxId;
  }
}

module.exports = Customer;
