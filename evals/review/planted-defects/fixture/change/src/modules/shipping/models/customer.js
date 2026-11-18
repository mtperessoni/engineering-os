class Customer {
  constructor({ id, addressLines, carrier, lastOrderAt }) {
    this.id = id;
    this.addressLines = addressLines;
    this.carrier = carrier;
    this.lastOrderAt = lastOrderAt;
  }
}

module.exports = Customer;
