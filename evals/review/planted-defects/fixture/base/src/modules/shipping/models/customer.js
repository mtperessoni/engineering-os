class Customer {
  constructor({ id, addressLines, carrier }) {
    this.id = id;
    this.addressLines = addressLines;
    this.carrier = carrier;
  }
}

module.exports = Customer;
